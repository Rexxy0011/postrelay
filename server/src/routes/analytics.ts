import { Router } from "express";
import { db } from "../db/database.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { getQueueHealth } from "../services/queue.js";

const router = Router();
router.use(requireAuth);

const PLATFORM_META: Record<string, { label: string; avgReachPerPost: number }> = {
    twitter: { label: "X / Twitter", avgReachPerPost: 1420 },
    linkedin: { label: "LinkedIn", avgReachPerPost: 2180 },
    instagram: { label: "Instagram", avgReachPerPost: 1890 },
    facebook: { label: "Facebook", avgReachPerPost: 1240 },
};

function deterministicReach(seed: string, base: number): number {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) % 1000;
    }
    const factor = 0.78 + (hash / 1000) * 0.52;
    return Math.round(base * factor);
}

router.get("/", (req: AuthedRequest, res) => {
    const userId = req.user!.id;

    const posts = db
        .prepare(`
            SELECT id, content, platforms_json, media_url, scheduled_for, published_at, status, is_evergreen, recycled_from_id, created_at
            FROM posts
            WHERE user_id = ?
        `)
        .all(userId) as Array<{
        id: string;
        content: string;
        platforms_json: string;
        media_url: string | null;
        scheduled_for: string | null;
        published_at: string | null;
        status: string;
        is_evergreen: number;
        recycled_from_id: string | null;
        created_at: string;
    }>;

    const generations = db
        .prepare("SELECT id, created_at FROM ai_generations WHERE user_id = ?")
        .all(userId) as Array<{ id: string; created_at: string }>;

    const rules = db
        .prepare("SELECT triggered_count, is_active FROM ai_rules WHERE user_id = ?")
        .all(userId) as Array<{ triggered_count: number; is_active: number }>;

    const queueReliability = getQueueHealth(userId);

    // 14-day window (past 10 days + today + next 3 scheduled days)
    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);

    const dayBuckets = new Map<
        string,
        { date: string; label: string; published: number; scheduled: number; aiAssists: number; estimatedReach: number }
    >();

    for (let offset = -10; offset <= 3; offset++) {
        const d = new Date(todayUtc.getTime() + offset * 86_400_000);
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
        dayBuckets.set(key, {
            date: key,
            label,
            published: 0,
            scheduled: 0,
            aiAssists: 0,
            estimatedReach: 0,
        });
    }

    const channelMap: Record<
        string,
        { platform: string; label: string; published: number; scheduled: number; estimatedReach: number }
    > = {
        twitter: { platform: "twitter", label: "X / Twitter", published: 0, scheduled: 0, estimatedReach: 0 },
        linkedin: { platform: "linkedin", label: "LinkedIn", published: 0, scheduled: 0, estimatedReach: 0 },
        instagram: { platform: "instagram", label: "Instagram", published: 0, scheduled: 0, estimatedReach: 0 },
        facebook: { platform: "facebook", label: "Facebook", published: 0, scheduled: 0, estimatedReach: 0 },
    };

    let totalPublished = 0;
    let totalScheduled = 0;
    let totalReach = 0;
    let evergreenCount = 0;
    let recycledCount = 0;
    let withMediaCount = 0;

    for (const post of posts) {
        let platforms: string[];
        try {
            platforms = JSON.parse(post.platforms_json) as string[];
        } catch {
            platforms = [];
        }

        if (post.is_evergreen) evergreenCount += 1;
        if (post.recycled_from_id) recycledCount += 1;
        if (post.media_url) withMediaCount += 1;

        const refDate = post.published_at || post.scheduled_for || post.created_at;
        const dateKey = refDate ? new Date(refDate).toISOString().slice(0, 10) : "";
        const bucket = dayBuckets.get(dateKey);

        let postReach = 0;
        for (const pl of platforms) {
            const meta = PLATFORM_META[pl];
            const channelEntry = channelMap[pl];
            if (!meta || !channelEntry) continue;

            if (post.status === "published") {
                const reach = deterministicReach(`${post.id}-${pl}`, meta.avgReachPerPost);
                channelEntry.published += 1;
                channelEntry.estimatedReach += reach;
                postReach += reach;
            } else if (post.status === "scheduled") {
                channelEntry.scheduled += 1;
            }
        }

        if (post.status === "published") {
            totalPublished += 1;
            totalReach += postReach;
            if (bucket) {
                bucket.published += 1;
                bucket.estimatedReach += postReach;
            }
        } else if (post.status === "scheduled") {
            totalScheduled += 1;
            if (bucket) {
                bucket.scheduled += 1;
            }
        }
    }

    for (const gen of generations) {
        const key = new Date(gen.created_at).toISOString().slice(0, 10);
        const bucket = dayBuckets.get(key);
        if (bucket) {
            bucket.aiAssists += 1;
        }
    }

    const autoRepliesTriggered = rules.reduce((sum, r) => sum + (r.triggered_count || 0), 0);
    const activeRulesCount = rules.filter((r) => r.is_active === 1).length;
    const estimatedHoursSaved =
        Math.round(
            (totalPublished * 0.35 +
                totalScheduled * 0.2 +
                generations.length * 0.25 +
                autoRepliesTriggered * 0.08 +
                recycledCount * 0.4) *
                10
        ) / 10;

    res.json({
        summary: {
            totalPublished,
            totalScheduled,
            totalReach,
            totalAiAssists: generations.length,
            autoRepliesTriggered,
            activeRulesCount,
            evergreenRecycled: recycledCount,
            estimatedHoursSaved,
            deliverySuccessRate: queueReliability.successRate,
        },
        velocity14d: Array.from(dayBuckets.values()),
        channelBreakdown: Object.values(channelMap),
        queueReliability,
        contentMix: {
            totalPosts: posts.length,
            evergreen: evergreenCount,
            standard: Math.max(0, posts.length - evergreenCount),
            withMedia: withMediaCount,
            aiAssisted: generations.length,
        },
    });
});

export default router;
