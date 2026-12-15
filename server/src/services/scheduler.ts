import { db, logActivity, newId, nowIso } from "../db/database.js";
import { rewriteEvergreenPost } from "./ai.js";
import {
    getPublisherAdapter,
    type ConnectedAccount,
    type PlatformId,
    type PublishResult,
} from "./publisher/adapter.js";

interface PostRow {
    id: string;
    user_id: string;
    content: string;
    platforms_json: string;
    media_url: string | null;
    media_urls_json?: string | null;
    media_type: string | null;
    scheduled_for: string | null;
    status: string;
    is_evergreen?: number;
    recycle_interval_days?: number;
    retry_count?: number;
    max_retries?: number;
    next_retry_at?: string | null;
}

const BACKOFF_SECONDS = [10, 30, 90];

function recordJobRun(params: {
    postId: string;
    userId: string;
    status: "succeeded" | "retrying" | "dead_letter";
    attempt: number;
    maxAttempts: number;
    nextRetryAt?: string | null;
    errorMessage?: string | null;
    provider: string;
}) {
    const now = nowIso();
    db.prepare(`
        INSERT INTO job_runs (id, post_id, user_id, status, attempt, max_attempts, next_retry_at, error_message, provider, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        newId(),
        params.postId,
        params.userId,
        params.status,
        params.attempt,
        params.maxAttempts,
        params.nextRetryAt ?? null,
        params.errorMessage ?? null,
        params.provider,
        now,
        now
    );
}

export async function publishPostById(
    postId: string,
    opts?: {
        attemptNumber?: number;
        maxAttempts?: number;
        queueProvider?: string;
        allowRetrySchedule?: boolean;
    }
): Promise<{
    status: "published" | "retrying" | "failed";
    results: PublishResult[];
    error?: string;
    nextRetryAt?: string | null;
}> {
    const post = db.prepare("SELECT * FROM posts WHERE id = ?").get(postId) as PostRow | undefined;
    if (!post) {
        throw new Error("Post not found");
    }

    const maxAttempts = opts?.maxAttempts ?? post.max_retries ?? 3;
    const attemptNumber = opts?.attemptNumber ?? (post.retry_count ?? 0) + 1;
    const queueProvider = opts?.queueProvider ?? "sqlite-retry-worker";
    const allowRetrySchedule = opts?.allowRetrySchedule ?? false;

    const platforms = JSON.parse(post.platforms_json) as PlatformId[];
    const accounts = db
        .prepare("SELECT * FROM social_accounts WHERE user_id = ? AND status = 'connected'")
        .all(post.user_id) as ConnectedAccount[];

    const adapter = getPublisherAdapter();
    const results: PublishResult[] = [];
    const errors: string[] = [];

    for (const platform of platforms) {
        const account = accounts.find((a) => a.platform === platform);
        if (!account) {
            errors.push(`No active ${platform} account connected`);
            continue;
        }
        let parsedMediaUrls: string[] = [];
        if (post.media_urls_json) {
            try {
                const arr = JSON.parse(post.media_urls_json);
                if (Array.isArray(arr)) {
                    parsedMediaUrls = arr.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
                }
            } catch {
                // fallback
            }
        }
        if (parsedMediaUrls.length === 0 && post.media_url) {
            parsedMediaUrls = [post.media_url];
        }

        try {
            const res = await adapter.publish(
                {
                    id: post.id,
                    content: post.content,
                    mediaUrl: parsedMediaUrls[0] ?? post.media_url,
                    mediaUrls: parsedMediaUrls,
                    mediaType: post.media_type,
                },
                account
            );
            results.push(res);
        } catch (err) {
            errors.push(`${platform}: ${err instanceof Error ? err.message : "publish error"}`);
        }
    }

    const timestamp = nowIso();
    if (results.length > 0 && errors.length === 0) {
        db.prepare(`
            UPDATE posts
            SET status = 'published', published_at = ?, error_message = NULL, publish_results_json = ?, retry_count = 0, next_retry_at = NULL, updated_at = ?
            WHERE id = ?
        `).run(timestamp, JSON.stringify(results), timestamp, post.id);

        recordJobRun({
            postId: post.id,
            userId: post.user_id,
            status: "succeeded",
            attempt: attemptNumber,
            maxAttempts,
            provider: queueProvider,
        });

        const platformNames = results.map((r) => r.platform).join(", ");
        logActivity({
            userId: post.user_id,
            actionType: "POST_PUBLISHED",
            description: `Published post to ${platformNames}`,
            relatedPostId: post.id,
            metadata: { provider: adapter.name, queueProvider, attempt: attemptNumber, results },
        });

        // Evergreen Relay: automatically schedule a freshly rewritten follow-up when enabled
        if (post.is_evergreen) {
            const existingSequel = db
                .prepare("SELECT id FROM posts WHERE recycled_from_id = ? AND status = 'scheduled'")
                .get(post.id);

            if (!existingSequel) {
                try {
                    const owner = db
                        .prepare("SELECT brand_voice FROM users WHERE id = ?")
                        .get(post.user_id) as { brand_voice?: string } | undefined;
                    const refreshed = await rewriteEvergreenPost({
                        originalContent: post.content,
                        platforms,
                        brandVoice: owner?.brand_voice,
                    });
                    const days = post.recycle_interval_days || 14;
                    const nextRun = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
                    nextRun.setMinutes(0, 0, 0);
                    const sequelId = newId();
                    db.prepare(`
                        INSERT INTO posts (id, user_id, content, platforms_json, media_url, media_urls_json, media_type, scheduled_for, status, is_evergreen, recycle_interval_days, recycled_from_id, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', 1, ?, ?, ?, ?)
                    `).run(
                        sequelId,
                        post.user_id,
                        refreshed.content,
                        post.platforms_json,
                        post.media_url,
                        post.media_urls_json,
                        post.media_type,
                        nextRun.toISOString(),
                        days,
                        post.id,
                        timestamp,
                        timestamp
                    );
                    logActivity({
                        userId: post.user_id,
                        actionType: "EVERGREEN_RECYCLED",
                        description: `Evergreen Relay auto-scheduled refreshed post in ${days} days`,
                        relatedPostId: sequelId,
                        metadata: { recycledFromId: post.id },
                    });
                } catch (err) {
                    console.warn("[Scheduler] Evergreen recycle skipped:", err instanceof Error ? err.message : err);
                }
            }
        }

        return { status: "published", results };
    }

    const errorMessage = errors.join("; ") || "No target platforms selected";

    // Exponential backoff retry for background worker deliveries before marking dead-letter failed
    if (allowRetrySchedule && attemptNumber < maxAttempts) {
        const delaySec = BACKOFF_SECONDS[Math.min(attemptNumber - 1, BACKOFF_SECONDS.length - 1)] ?? 90;
        const nextRetryAt = new Date(Date.now() + delaySec * 1000).toISOString();

        db.prepare(`
            UPDATE posts
            SET status = 'scheduled', retry_count = ?, next_retry_at = ?, error_message = ?, publish_results_json = ?, updated_at = ?
            WHERE id = ?
        `).run(attemptNumber, nextRetryAt, errorMessage, JSON.stringify(results), timestamp, post.id);

        recordJobRun({
            postId: post.id,
            userId: post.user_id,
            status: "retrying",
            attempt: attemptNumber,
            maxAttempts,
            nextRetryAt,
            errorMessage,
            provider: queueProvider,
        });

        logActivity({
            userId: post.user_id,
            actionType: "POST_RETRY_SCHEDULED",
            description: `Publish attempt ${attemptNumber}/${maxAttempts} failed; retrying in ${delaySec}s`,
            relatedPostId: post.id,
            metadata: { errors, nextRetryAt, attemptNumber, maxAttempts },
        });

        return { status: "retrying", results, error: errorMessage, nextRetryAt };
    }

    db.prepare(`
        UPDATE posts
        SET status = 'failed', retry_count = ?, next_retry_at = NULL, error_message = ?, publish_results_json = ?, updated_at = ?
        WHERE id = ?
    `).run(attemptNumber, errorMessage, JSON.stringify(results), timestamp, post.id);

    recordJobRun({
        postId: post.id,
        userId: post.user_id,
        status: "dead_letter",
        attempt: attemptNumber,
        maxAttempts,
        errorMessage,
        provider: queueProvider,
    });

    logActivity({
        userId: post.user_id,
        actionType: "POST_FAILED",
        description: `Failed to publish post: ${errorMessage}`,
        relatedPostId: post.id,
        metadata: { errors, attemptNumber, maxAttempts },
    });

    return { status: "failed", results, error: errorMessage };
}

let isTickRunning = false;

export async function processDueScheduledPosts(): Promise<number> {
    if (isTickRunning) return 0;
    isTickRunning = true;
    let processed = 0;

    try {
        const now = nowIso();
        const duePosts = db
            .prepare(`
                SELECT id FROM posts
                WHERE status = 'scheduled'
                  AND (
                      (next_retry_at IS NOT NULL AND next_retry_at <= ?)
                      OR (next_retry_at IS NULL AND scheduled_for IS NOT NULL AND scheduled_for <= ?)
                  )
                ORDER BY COALESCE(next_retry_at, scheduled_for) ASC
                LIMIT 20
            `)
            .all(now, now) as { id: string }[];

        for (const row of duePosts) {
            await publishPostById(row.id, {
                queueProvider: "sqlite-retry-worker",
                allowRetrySchedule: true,
            });
            processed += 1;
        }
    } catch (err) {
        console.error("[Scheduler] Error processing due posts:", err);
    } finally {
        isTickRunning = false;
    }

    return processed;
}

export function startLocalRetryWorker(intervalMs = 10_000): NodeJS.Timeout {
    console.log(`[Scheduler] SQLite exponential-backoff worker started (polling every ${intervalMs / 1000}s)`);
    void processDueScheduledPosts();
    return setInterval(() => {
        void processDueScheduledPosts();
    }, intervalMs);
}
