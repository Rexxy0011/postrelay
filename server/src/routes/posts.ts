import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { getPlanLimits } from "../config/plans.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { rewriteEvergreenPost } from "../services/ai.js";
import { enqueueScheduledPost, getQueueHealth } from "../services/queue.js";
import { publishPostById } from "../services/scheduler.js";

const router = Router();
router.use(requireAuth);

const platformEnum = z.enum(["twitter", "linkedin", "facebook", "instagram"]);

const createPostSchema = z.object({
    content: z.string().trim().min(1, "Post content cannot be empty").max(5000),
    platforms: z.array(platformEnum).min(1, "Select at least one platform"),
    mediaUrl: z.string().trim().nullable().optional(),
    mediaUrls: z.array(z.string().trim().min(1)).max(10).optional(),
    mediaType: z.enum(["image", "video"]).nullable().optional(),
    mode: z.enum(["draft", "schedule", "publish_now"]).default("draft"),
    scheduledFor: z.string().datetime({ offset: true }).nullable().optional(),
    isEvergreen: z.boolean().optional().default(false),
    recycleIntervalDays: z.number().int().min(3).max(90).optional().default(14),
});

const updatePostSchema = z.object({
    content: z.string().trim().min(1).max(5000).optional(),
    platforms: z.array(platformEnum).min(1).optional(),
    mediaUrl: z.string().trim().nullable().optional(),
    mediaUrls: z.array(z.string().trim().min(1)).max(10).optional(),
    mediaType: z.enum(["image", "video"]).nullable().optional(),
    status: z.enum(["draft", "scheduled"]).optional(),
    scheduledFor: z.string().datetime({ offset: true }).nullable().optional(),
    isEvergreen: z.boolean().optional(),
    recycleIntervalDays: z.number().int().min(3).max(90).optional(),
});

interface RawPost {
    id: string;
    user_id: string;
    content: string;
    platforms_json: string;
    media_url: string | null;
    media_urls_json?: string | null;
    media_type: string | null;
    scheduled_for: string | null;
    published_at: string | null;
    status: string;
    error_message: string | null;
    publish_results_json: string | null;
    is_evergreen: number;
    recycle_interval_days: number;
    recycled_from_id: string | null;
    retry_count?: number;
    next_retry_at?: string | null;
    created_at: string;
    updated_at: string;
}

function parseMediaUrls(row: Pick<RawPost, "media_url" | "media_urls_json">): string[] {
    if (row.media_urls_json) {
        try {
            const parsed = JSON.parse(row.media_urls_json);
            if (Array.isArray(parsed)) {
                const cleaned = parsed.filter((u): u is string => typeof u === "string" && u.trim().length > 0);
                if (cleaned.length > 0) return cleaned;
            }
        } catch {
            // fallback to media_url
        }
    }
    return row.media_url ? [row.media_url] : [];
}

function serializePost(row: RawPost) {
    const mediaUrls = parseMediaUrls(row);
    return {
        id: row.id,
        content: row.content,
        platforms: JSON.parse(row.platforms_json) as string[],
        mediaUrl: mediaUrls[0] ?? row.media_url,
        mediaUrls,
        mediaType: row.media_type,
        scheduledFor: row.scheduled_for,
        publishedAt: row.published_at,
        status: row.status,
        errorMessage: row.error_message,
        publishResults: row.publish_results_json ? JSON.parse(row.publish_results_json) : [],
        isEvergreen: Boolean(row.is_evergreen),
        recycleIntervalDays: row.recycle_interval_days || 14,
        recycledFromId: row.recycled_from_id ?? null,
        retryCount: row.retry_count ?? 0,
        nextRetryAt: row.next_retry_at ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

router.get("/", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const channel = typeof req.query.channel === "string" ? req.query.channel.trim().toLowerCase() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    let rows: RawPost[];
    if (status && ["draft", "scheduled", "published", "failed"].includes(status)) {
        rows = db
            .prepare("SELECT * FROM posts WHERE user_id = ? AND status = ? ORDER BY COALESCE(scheduled_for, created_at) DESC")
            .all(userId, status) as RawPost[];
    } else {
        rows = db
            .prepare("SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC")
            .all(userId) as RawPost[];
    }

    let posts = rows.map(serializePost);
    if (channel && ["twitter", "linkedin", "facebook", "instagram"].includes(channel)) {
        posts = posts.filter((p) => p.platforms.includes(channel));
    }
    if (search) {
        posts = posts.filter(
            (p) =>
                p.content.toLowerCase().includes(search) ||
                p.platforms.some((pl) => pl.toLowerCase().includes(search))
        );
    }

    res.json({ posts });
});

router.get("/gaps", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const rawDays = Number(req.query.days ?? 7);
    const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.trunc(rawDays), 1), 30) : 7;

    const existing = db
        .prepare("SELECT scheduled_for, published_at FROM posts WHERE user_id = ? AND status IN ('scheduled', 'published')")
        .all(userId) as Array<{ scheduled_for: string | null; published_at: string | null }>;

    const occupiedDates = new Set<string>();
    for (const row of existing) {
        const ref = row.scheduled_for || row.published_at;
        if (!ref) continue;
        const d = new Date(ref);
        if (!Number.isNaN(d.getTime())) {
            occupiedDates.add(d.toISOString().slice(0, 10));
        }
    }

    const gaps: Array<{ dateKey: string; label: string; suggestedIso: string }> = [];
    const today = new Date();
    for (let offset = 1; offset <= days; offset++) {
        const candidate = new Date(
            Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset, 10, 0, 0)
        );
        const dateKey = candidate.toISOString().slice(0, 10);
        if (!occupiedDates.has(dateKey)) {
            gaps.push({
                dateKey,
                label: candidate.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                }),
                suggestedIso: candidate.toISOString(),
            });
        }
    }

    res.json({ gaps });
});

router.get("/queue/health", (req: AuthedRequest, res) => {
    res.json({ queue: getQueueHealth(req.user!.id) });
});

router.post("/", async (req: AuthedRequest, res) => {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post data" });
        return;
    }

    const {
        content,
        platforms,
        mediaUrl,
        mediaUrls: incomingMediaUrls,
        mediaType,
        mode,
        scheduledFor,
        isEvergreen,
        recycleIntervalDays,
    } = parsed.data;
    const normalizedMediaUrls =
        incomingMediaUrls && incomingMediaUrls.length > 0
            ? incomingMediaUrls.slice(0, 10)
            : mediaUrl
              ? [mediaUrl]
              : [];
    const primaryMediaUrl = normalizedMediaUrls[0] ?? null;
    const mediaUrlsJson = normalizedMediaUrls.length > 0 ? JSON.stringify(normalizedMediaUrls) : null;
    const userId = req.user!.id;
    const limits = getPlanLimits(req.user!.plan);

    if (isEvergreen && !limits.hasEvergreenRelay) {
        res.status(403).json({
            error: "Evergreen Relay requires PostRelay Pro or Studio. Upgrade in Settings to unlock.",
        });
        return;
    }

    if (mode === "schedule" && limits.maxScheduledPostsPerMonth !== null) {
        const monthStart = new Date();
        monthStart.setUTCDate(1);
        monthStart.setUTCHours(0, 0, 0, 0);
        const countRow = db
            .prepare(
                "SELECT COUNT(*) as total FROM posts WHERE user_id = ? AND status = 'scheduled' AND created_at >= ?"
            )
            .get(userId, monthStart.toISOString()) as { total: number };
        if (countRow.total >= limits.maxScheduledPostsPerMonth) {
            res.status(403).json({
                error: `Starter (Free) includes up to ${limits.maxScheduledPostsPerMonth} scheduled posts per month. Upgrade in Settings for unlimited scheduling.`,
            });
            return;
        }
    }

    if (mode === "schedule" && !scheduledFor) {
        res.status(400).json({ error: "Please choose a date and time to schedule this post" });
        return;
    }

    const id = newId();
    const now = nowIso();
    const initialStatus = mode === "schedule" ? "scheduled" : "draft";

    db.prepare(`
        INSERT INTO posts (id, user_id, content, platforms_json, media_url, media_urls_json, media_type, scheduled_for, status, is_evergreen, recycle_interval_days, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        userId,
        content,
        JSON.stringify(platforms),
        primaryMediaUrl,
        mediaUrlsJson,
        primaryMediaUrl ? mediaType ?? "image" : null,
        mode === "schedule" ? scheduledFor ?? null : mode === "publish_now" ? now : null,
        initialStatus,
        isEvergreen ? 1 : 0,
        recycleIntervalDays,
        now,
        now
    );

    if (mode === "publish_now") {
        await publishPostById(id);
    } else if (mode === "schedule") {
        await enqueueScheduledPost(id, scheduledFor);
        logActivity({
            userId,
            actionType: "POST_SCHEDULED",
            description: `Scheduled post for ${platforms.join(", ")}`,
            relatedPostId: id,
            metadata: { scheduledFor },
        });
    } else {
        logActivity({
            userId,
            actionType: "DRAFT_SAVED",
            description: `Saved draft for ${platforms.join(", ")}`,
            relatedPostId: id,
        });
    }

    const created = db.prepare("SELECT * FROM posts WHERE id = ?").get(id) as RawPost;
    res.status(201).json({ post: serializePost(created) });
});

router.patch("/:id", (req: AuthedRequest, res) => {
    const parsed = updatePostSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update" });
        return;
    }

    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT * FROM posts WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as RawPost | undefined;

    if (!existing) {
        res.status(404).json({ error: "Post not found" });
        return;
    }

    const nextContent = parsed.data.content ?? existing.content;
    const nextPlatforms = parsed.data.platforms ? JSON.stringify(parsed.data.platforms) : existing.platforms_json;
    const existingMediaUrls = parseMediaUrls(existing);
    const nextMediaUrls =
        parsed.data.mediaUrls !== undefined
            ? parsed.data.mediaUrls.slice(0, 10)
            : parsed.data.mediaUrl !== undefined
              ? parsed.data.mediaUrl
                  ? [parsed.data.mediaUrl]
                  : []
              : existingMediaUrls;
    const nextMediaUrl = nextMediaUrls[0] ?? null;
    const nextMediaUrlsJson = nextMediaUrls.length > 0 ? JSON.stringify(nextMediaUrls) : null;
    const nextMediaType = nextMediaUrl ? parsed.data.mediaType ?? existing.media_type ?? "image" : null;
    const nextStatus = parsed.data.status ?? existing.status;
    const nextScheduledFor =
        parsed.data.scheduledFor !== undefined ? parsed.data.scheduledFor : existing.scheduled_for;
    const nextEvergreen = parsed.data.isEvergreen !== undefined ? (parsed.data.isEvergreen ? 1 : 0) : existing.is_evergreen;
    const nextRecycleDays = parsed.data.recycleIntervalDays ?? existing.recycle_interval_days ?? 14;

    if (nextStatus === "scheduled" && !nextScheduledFor) {
        res.status(400).json({ error: "Scheduled posts require a schedule date/time" });
        return;
    }

    db.prepare(`
        UPDATE posts
        SET content = ?, platforms_json = ?, media_url = ?, media_urls_json = ?, media_type = ?, status = ?, scheduled_for = ?, is_evergreen = ?, recycle_interval_days = ?, error_message = NULL, updated_at = ?
        WHERE id = ? AND user_id = ?
    `).run(
        nextContent,
        nextPlatforms,
        nextMediaUrl,
        nextMediaUrlsJson,
        nextMediaType,
        nextStatus,
        nextScheduledFor,
        nextEvergreen,
        nextRecycleDays,
        nowIso(),
        existing.id,
        userId
    );

    const updated = db.prepare("SELECT * FROM posts WHERE id = ?").get(existing.id) as RawPost;
    res.json({ post: serializePost(updated) });
});

router.post("/:id/recycle", async (req: AuthedRequest, res) => {
    const user = req.user!;
    const limits = getPlanLimits(user.plan);
    if (!limits.hasEvergreenRelay) {
        res.status(403).json({
            error: "Evergreen Relay requires PostRelay Pro or Studio. Upgrade in Settings to unlock.",
        });
        return;
    }
    const existing = db
        .prepare("SELECT * FROM posts WHERE id = ? AND user_id = ?")
        .get(req.params.id, user.id) as RawPost | undefined;

    if (!existing) {
        res.status(404).json({ error: "Post not found" });
        return;
    }

    const platforms = JSON.parse(existing.platforms_json) as string[];
    const rewritten = await rewriteEvergreenPost({
        originalContent: existing.content,
        platforms,
        brandVoice: user.brand_voice,
    });

    const intervalDays = existing.recycle_interval_days || 14;
    const nextDate = new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000);
    nextDate.setMinutes(0, 0, 0);

    const newPostId = newId();
    const now = nowIso();
    db.prepare(`
        INSERT INTO posts (id, user_id, content, platforms_json, media_url, media_urls_json, media_type, scheduled_for, status, is_evergreen, recycle_interval_days, recycled_from_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?, ?)
    `).run(
        newPostId,
        user.id,
        rewritten.content,
        existing.platforms_json,
        existing.media_url,
        existing.media_urls_json,
        existing.media_type,
        nextDate.toISOString(),
        existing.is_evergreen ? 1 : 0,
        intervalDays,
        existing.id,
        now,
        now
    );

    logActivity({
        userId: user.id,
        actionType: "EVERGREEN_RECYCLED",
        description: `Evergreen Relay refreshed & queued post for ${nextDate.toLocaleDateString()}`,
        relatedPostId: newPostId,
        metadata: { recycledFromId: existing.id, providerMode: rewritten.providerMode },
    });

    const created = db.prepare("SELECT * FROM posts WHERE id = ?").get(newPostId) as RawPost;
    res.status(201).json({ post: serializePost(created), providerMode: rewritten.providerMode });
});

router.post("/:id/publish-now", async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT id FROM posts WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as { id: string } | undefined;

    if (!existing) {
        res.status(404).json({ error: "Post not found" });
        return;
    }

    const outcome = await publishPostById(existing.id);
    const updated = db.prepare("SELECT * FROM posts WHERE id = ?").get(existing.id) as RawPost;
    res.json({ post: serializePost(updated), outcome });
});

router.post("/:id/retry", async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT * FROM posts WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as RawPost | undefined;

    if (!existing) {
        res.status(404).json({ error: "Post not found" });
        return;
    }

    db.prepare(`
        UPDATE posts
        SET status = 'scheduled', retry_count = 0, next_retry_at = NULL, error_message = NULL, updated_at = ?
        WHERE id = ? AND user_id = ?
    `).run(nowIso(), existing.id, userId);

    const outcome = await publishPostById(existing.id, { attemptNumber: 1 });
    const updated = db.prepare("SELECT * FROM posts WHERE id = ?").get(existing.id) as RawPost;
    res.json({ post: serializePost(updated), outcome });
});

router.delete("/:id", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const result = db.prepare("DELETE FROM posts WHERE id = ? AND user_id = ?").run(req.params.id, userId);
    if (result.changes === 0) {
        res.status(404).json({ error: "Post not found" });
        return;
    }
    res.json({ deleted: true });
});

export default router;
