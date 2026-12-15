import { Router } from "express";
import { db } from "../db/database.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { getAiMode } from "../services/ai.js";
import { getCryptomusMode, getStripeMode } from "../services/payments.js";
import { getPublisherAdapter } from "../services/publisher/adapter.js";
import { getQueueMode } from "../services/queue.js";
import { getStorageMode } from "../services/storage.js";

const router = Router();
router.use(requireAuth);

router.get("/activity", (req: AuthedRequest, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const rows = db
        .prepare(`
            SELECT a.*, p.content as post_content
            FROM activities a
            LEFT JOIN posts p ON p.id = a.related_post_id
            WHERE a.user_id = ?
            ORDER BY a.created_at DESC
            LIMIT ?
        `)
        .all(req.user!.id, limit) as Array<{
        id: string;
        action_type: string;
        description: string;
        related_post_id: string | null;
        post_content: string | null;
        metadata_json: string | null;
        created_at: string;
    }>;

    res.json({
        activities: rows.map((r) => ({
            id: r.id,
            actionType: r.action_type,
            description: r.description,
            relatedPostId: r.related_post_id,
            relatedPostPreview: r.post_content ? r.post_content.slice(0, 120) : null,
            metadata: r.metadata_json ? JSON.parse(r.metadata_json) : null,
            createdAt: r.created_at,
        })),
    });
});

router.get("/dashboard/stats", (req: AuthedRequest, res) => {
    const userId = req.user!.id;

    const countPost = (status: string) =>
        (
            db
                .prepare("SELECT COUNT(*) as c FROM posts WHERE user_id = ? AND status = ?")
                .get(userId, status) as { c: number }
        ).c;

    const connectedAccounts = (
        db
            .prepare("SELECT COUNT(*) as c FROM social_accounts WHERE user_id = ? AND status = 'connected'")
            .get(userId) as { c: number }
    ).c;

    const activeRules = (
        db
            .prepare("SELECT COUNT(*) as c FROM ai_rules WHERE user_id = ? AND is_active = 1")
            .get(userId) as { c: number }
    ).c;

    const totalGenerations = (
        db.prepare("SELECT COUNT(*) as c FROM ai_generations WHERE user_id = ?").get(userId) as { c: number }
    ).c;

    const upcomingRows = db
        .prepare(`
            SELECT id, content, platforms_json, media_url, media_urls_json, scheduled_for, status
            FROM posts
            WHERE user_id = ? AND status = 'scheduled'
            ORDER BY scheduled_for ASC
            LIMIT 5
        `)
        .all(userId) as Array<{
        id: string;
        content: string;
        platforms_json: string;
        media_url: string | null;
        media_urls_json: string | null;
        scheduled_for: string;
        status: string;
    }>;

    const allPostsForAnalytics = db
        .prepare("SELECT platforms_json, scheduled_for, published_at, status FROM posts WHERE user_id = ?")
        .all(userId) as Array<{
        platforms_json: string;
        scheduled_for: string | null;
        published_at: string | null;
        status: string;
    }>;

    // Channel queue counts (scheduled per platform) for Buffer-style Channels Sidebar
    const channelCounts: Record<string, number> = { twitter: 0, linkedin: 0, instagram: 0, facebook: 0 };
    for (const p of allPostsForAnalytics) {
        if (p.status !== "scheduled") continue;
        try {
            const plats = JSON.parse(p.platforms_json) as string[];
            for (const pl of plats) {
                channelCounts[pl] = (channelCounts[pl] || 0) + 1;
            }
        } catch {
            // ignore malformed
        }
    }

    // Buffer-style Weekly Posting Goal & Consistency Streak (Mon -> Sun)
    const now = new Date();
    const dayOfWeek = (now.getUTCDay() + 6) % 7; // Mon=0 ... Sun=6
    const mondayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayOfWeek));
    const todayKey = now.toISOString().slice(0, 10);
    const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const countsByDate = new Map<string, number>();
    for (const p of allPostsForAnalytics) {
        if (p.status !== "published" && p.status !== "scheduled") continue;
        const ref = p.published_at || p.scheduled_for;
        if (!ref) continue;
        const d = new Date(ref);
        if (Number.isNaN(d.getTime())) continue;
        const key = d.toISOString().slice(0, 10);
        countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
    }

    const weekDays = dayLabels.map((label, idx) => {
        const d = new Date(mondayUtc.getTime() + idx * 86_400_000);
        const dateKey = d.toISOString().slice(0, 10);
        const count = countsByDate.get(dateKey) || 0;
        return { label, dateKey, count, hasPost: count > 0, isToday: dateKey === todayKey };
    });

    const postsThisWeek = weekDays.reduce((sum, d) => sum + d.count, 0);
    const weeklyGoal = req.user!.weekly_goal || 5;
    const totalIdeas = (
        db.prepare("SELECT COUNT(*) as c FROM ideas WHERE user_id = ?").get(userId) as { c: number }
    ).c;

    // Count consecutive active weeks (including current week if postsThisWeek > 0)
    let streakWeeks = postsThisWeek > 0 ? 1 : 0;
    if (streakWeeks > 0) {
        for (let w = 1; w <= 12; w++) {
            const wStart = mondayUtc.getTime() - w * 7 * 86_400_000;
            const wEnd = wStart + 7 * 86_400_000;
            let active = false;
            for (const key of countsByDate.keys()) {
                const ts = new Date(`${key}T00:00:00Z`).getTime();
                if (ts >= wStart && ts < wEnd) {
                    active = true;
                    break;
                }
            }
            if (active) streakWeeks += 1;
            else break;
        }
    }

    res.json({
        stats: {
            scheduled: countPost("scheduled"),
            published: countPost("published"),
            drafts: countPost("draft"),
            failed: countPost("failed"),
            connectedAccounts,
            activeRules,
            totalGenerations,
            totalIdeas,
            aiCreditsUsed: req.user!.ai_credits_used,
            aiCreditsLimit: req.user!.ai_credits_limit,
        },
        consistency: {
            weeklyGoal,
            postsThisWeek,
            streakWeeks,
            days: weekDays,
        },
        channelCounts,
        upcomingPosts: upcomingRows.map((p) => {
            let mediaUrls: string[] = [];
            if (p.media_urls_json) {
                try {
                    const parsed = JSON.parse(p.media_urls_json) as unknown;
                    if (Array.isArray(parsed)) {
                        mediaUrls = parsed.filter((u): u is string => typeof u === "string" && u.length > 0);
                    }
                } catch {
                    mediaUrls = [];
                }
            }
            if (mediaUrls.length === 0 && p.media_url) {
                mediaUrls = [p.media_url];
            }
            return {
                id: p.id,
                content: p.content,
                platforms: JSON.parse(p.platforms_json) as string[],
                mediaUrl: mediaUrls[0] ?? p.media_url,
                mediaUrls,
                scheduledFor: p.scheduled_for,
                status: p.status,
            };
        }),
        system: {
            aiMode: getAiMode(),
            publisherMode: getPublisherAdapter().name,
            queueMode: getQueueMode(),
            storageMode: getStorageMode(),
            stripeMode: getStripeMode(),
            cryptomusMode: getCryptomusMode(),
        },
    });
});

export default router;
