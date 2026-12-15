import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { db } from "../db/database.js";
import { publishPostById, startLocalRetryWorker } from "./scheduler.js";

export type QueueMode = "bullmq-redis" | "sqlite-retry-worker";

interface PublishJobPayload {
    postId: string;
}

const QUEUE_NAME = "postrelay-publish";

let redisConnection: Redis | null = null;
let publishQueue: Queue<PublishJobPayload> | null = null;
let publishWorker: Worker<PublishJobPayload> | null = null;
let localTimer: NodeJS.Timeout | null = null;

export function getQueueMode(): QueueMode {
    return process.env.REDIS_URL?.trim() ? "bullmq-redis" : "sqlite-retry-worker";
}

function initRedisQueue(): boolean {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) return false;

    try {
        redisConnection = new Redis(redisUrl, {
            maxRetriesPerRequest: null,
            enableReadyCheck: false,
        });

        redisConnection.on("error", (err: Error) => {
            console.warn("[Queue] Redis connection warning:", err.message);
        });

        publishQueue = new Queue<PublishJobPayload>(QUEUE_NAME, {
            connection: redisConnection as unknown as never,
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 5000,
                },
                removeOnComplete: { count: 200 },
                removeOnFail: { count: 200 },
            },
        });

        publishWorker = new Worker<PublishJobPayload>(
            QUEUE_NAME,
            async (job) => {
                const outcome = await publishPostById(job.data.postId, {
                    attemptNumber: job.attemptsMade + 1,
                    maxAttempts: job.opts.attempts ?? 3,
                    queueProvider: "bullmq-redis",
                });
                if (outcome.status === "failed") {
                    throw new Error(outcome.error || "Publish failed");
                }
                return outcome;
            },
            {
                connection: redisConnection.duplicate() as unknown as never,
                concurrency: 5,
            }
        );

        publishWorker.on("failed", (job, err) => {
            console.warn(
                `[Queue] BullMQ job ${job?.id ?? "unknown"} failed (attempt ${job?.attemptsMade ?? 0}): ${err.message}`
            );
        });

        console.log("[Queue] BullMQ + Redis worker initialized");
        return true;
    } catch (err) {
        console.warn("[Queue] Failed to initialize Redis BullMQ, falling back to SQLite retry worker:", err);
        return false;
    }
}

export function startPublishingQueue(): void {
    const redisStarted = initRedisQueue();
    if (!redisStarted) {
        localTimer = startLocalRetryWorker(10_000);
    }
}

export async function enqueueScheduledPost(postId: string, scheduledForIso?: string | null): Promise<void> {
    if (!publishQueue) return;

    const targetTime = scheduledForIso ? new Date(scheduledForIso).getTime() : Date.now();
    const delayMs = Math.max(0, Number.isNaN(targetTime) ? 0 : targetTime - Date.now());

    try {
        await publishQueue.add(
            "publish-post",
            { postId },
            {
                jobId: `post_${postId}_${Date.now()}`,
                delay: delayMs,
                attempts: 3,
                backoff: { type: "exponential", delay: 5000 },
            }
        );
    } catch (err) {
        console.warn("[Queue] Could not enqueue BullMQ job:", err instanceof Error ? err.message : err);
    }
}

export async function closePublishingQueue(): Promise<void> {
    if (localTimer) {
        clearInterval(localTimer);
        localTimer = null;
    }
    if (publishWorker) {
        await publishWorker.close();
        publishWorker = null;
    }
    if (publishQueue) {
        await publishQueue.close();
        publishQueue = null;
    }
    if (redisConnection) {
        redisConnection.disconnect();
        redisConnection = null;
    }
}

export function getQueueHealth(userId: string) {
    const runs = db
        .prepare(`
            SELECT status, COUNT(*) as c
            FROM job_runs
            WHERE user_id = ?
            GROUP BY status
        `)
        .all(userId) as Array<{ status: string; c: number }>;

    const counts: Record<string, number> = { succeeded: 0, retrying: 0, dead_letter: 0 };
    for (const r of runs) {
        counts[r.status] = r.c;
    }

    const publishedPosts = (
        db
            .prepare("SELECT COUNT(*) as c FROM posts WHERE user_id = ? AND status = 'published'")
            .get(userId) as { c: number }
    ).c;

    const failedPosts = (
        db
            .prepare("SELECT COUNT(*) as c FROM posts WHERE user_id = ? AND status = 'failed'")
            .get(userId) as { c: number }
    ).c;

    const retryingPosts = (
        db
            .prepare("SELECT COUNT(*) as c FROM posts WHERE user_id = ? AND status = 'scheduled' AND retry_count > 0")
            .get(userId) as { c: number }
    ).c;

    const totalCompleted = publishedPosts + failedPosts;
    const successRate = totalCompleted > 0 ? Math.round((publishedPosts / totalCompleted) * 1000) / 10 : 100;

    return {
        mode: getQueueMode(),
        succeeded: Math.max(counts.succeeded, publishedPosts),
        retried: counts.retrying + retryingPosts,
        deadLetter: Math.max(counts.dead_letter, failedPosts),
        successRate,
    };
}
