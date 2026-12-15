import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { getPlanLimits } from "../config/plans.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const createRuleSchema = z.object({
    name: z.string().trim().min(2, "Rule name is required").max(80),
    platform: z.enum(["twitter", "linkedin", "facebook", "instagram"]),
    triggerType: z.enum(["comment", "mention", "dm"]).default("comment"),
    postId: z.string().trim().min(1).nullable().optional(),
    keywords: z.string().trim().max(240).default(""),
    replyTone: z.string().trim().default("Friendly"),
    instructions: z.string().trim().max(500).default(""),
});

const updateRuleSchema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    postId: z.string().trim().min(1).nullable().optional(),
    keywords: z.string().trim().max(240).optional(),
    replyTone: z.string().trim().optional(),
    instructions: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional(),
});

interface RawRuleWithPost {
    id: string;
    name: string;
    platform: string;
    trigger_type: string;
    post_id: string | null;
    keywords: string;
    reply_tone: string;
    instructions: string;
    is_active: number;
    triggered_count: number;
    created_at: string;
    post_content: string | null;
    post_media_url: string | null;
    post_status: string | null;
    post_published_at: string | null;
    post_scheduled_for: string | null;
}

const RULE_SELECT_SQL = `
    SELECT
        r.*,
        p.content AS post_content,
        p.media_url AS post_media_url,
        p.status AS post_status,
        p.published_at AS post_published_at,
        p.scheduled_for AS post_scheduled_for
    FROM ai_rules r
    LEFT JOIN posts p ON p.id = r.post_id AND p.user_id = r.user_id
`;

function serializeRule(r: RawRuleWithPost) {
    return {
        id: r.id,
        name: r.name,
        platform: r.platform,
        triggerType: r.trigger_type,
        postId: r.post_id ?? null,
        targetPost:
            r.post_id && r.post_content
                ? {
                      id: r.post_id,
                      content: r.post_content,
                      mediaUrl: r.post_media_url ?? null,
                      status: r.post_status ?? "draft",
                      publishedAt: r.post_published_at ?? null,
                      scheduledFor: r.post_scheduled_for ?? null,
                  }
                : null,
        keywords: r.keywords,
        replyTone: r.reply_tone,
        instructions: r.instructions,
        isActive: Boolean(r.is_active),
        triggeredCount: r.triggered_count,
        createdAt: r.created_at,
    };
}

function getRuleById(ruleId: string, userId: string): RawRuleWithPost | undefined {
    return db
        .prepare(`${RULE_SELECT_SQL} WHERE r.id = ? AND r.user_id = ?`)
        .get(ruleId, userId) as RawRuleWithPost | undefined;
}

router.get("/", (req: AuthedRequest, res) => {
    const rows = db
        .prepare(`${RULE_SELECT_SQL} WHERE r.user_id = ? ORDER BY r.created_at DESC`)
        .all(req.user!.id) as RawRuleWithPost[];
    res.json({ rules: rows.map(serializeRule) });
});

router.post("/", (req: AuthedRequest, res) => {
    const parsed = createRuleSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid rule" });
        return;
    }

    const limits = getPlanLimits(req.user!.plan);
    if (limits.maxAutoEngageRules !== null) {
        const countRow = db
            .prepare("SELECT COUNT(*) as total FROM ai_rules WHERE user_id = ?")
            .get(req.user!.id) as { total: number };
        if (countRow.total >= limits.maxAutoEngageRules) {
            res.status(403).json({
                error: `Starter (Free) includes ${limits.maxAutoEngageRules} Auto-Engage rule. Upgrade to Pro in Settings for unlimited rules.`,
            });
            return;
        }
    }

    const { name, platform, triggerType, postId: rawPostId, keywords, replyTone, instructions } = parsed.data;
    let resolvedPostId: string | null = null;
    if (rawPostId) {
        const ownedPost = db
            .prepare("SELECT id FROM posts WHERE id = ? AND user_id = ?")
            .get(rawPostId, req.user!.id) as { id: string } | undefined;
        if (!ownedPost) {
            res.status(400).json({ error: "Selected post was not found in your workspace." });
            return;
        }
        resolvedPostId = ownedPost.id;
    }

    const id = newId();
    db.prepare(`
        INSERT INTO ai_rules (id, user_id, name, platform, trigger_type, post_id, keywords, reply_tone, instructions, is_active, triggered_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)
    `).run(id, req.user!.id, name, platform, triggerType, resolvedPostId, keywords, replyTone, instructions, nowIso());

    logActivity({
        userId: req.user!.id,
        actionType: "AI_RULE_CREATED",
        description: resolvedPostId
            ? `Created post-specific AI auto-engage rule '${name}' for ${platform}`
            : `Created AI auto-engage rule '${name}' for ${platform}`,
        relatedPostId: resolvedPostId,
    });

    const created = getRuleById(id, req.user!.id)!;
    res.status(201).json({ rule: serializeRule(created) });
});

router.patch("/:id", (req: AuthedRequest, res) => {
    const parsed = updateRuleSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update" });
        return;
    }

    const existing = getRuleById(String(req.params.id), req.user!.id);
    if (!existing) {
        res.status(404).json({ error: "Rule not found" });
        return;
    }

    let nextPostId = existing.post_id;
    if (parsed.data.postId !== undefined) {
        if (parsed.data.postId === null) {
            nextPostId = null;
        } else {
            const ownedPost = db
                .prepare("SELECT id FROM posts WHERE id = ? AND user_id = ?")
                .get(parsed.data.postId, req.user!.id) as { id: string } | undefined;
            if (!ownedPost) {
                res.status(400).json({ error: "Selected post was not found in your workspace." });
                return;
            }
            nextPostId = ownedPost.id;
        }
    }

    db.prepare(`
        UPDATE ai_rules
        SET name = ?, post_id = ?, keywords = ?, reply_tone = ?, instructions = ?, is_active = ?
        WHERE id = ? AND user_id = ?
    `).run(
        parsed.data.name ?? existing.name,
        nextPostId,
        parsed.data.keywords ?? existing.keywords,
        parsed.data.replyTone ?? existing.reply_tone,
        parsed.data.instructions ?? existing.instructions,
        parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : existing.is_active,
        existing.id,
        req.user!.id
    );

    const updated = getRuleById(existing.id, req.user!.id)!;
    res.json({ rule: serializeRule(updated) });
});

router.delete("/:id", (req: AuthedRequest, res) => {
    const result = db.prepare("DELETE FROM ai_rules WHERE id = ? AND user_id = ?").run(req.params.id, req.user!.id);
    if (result.changes === 0) {
        res.status(404).json({ error: "Rule not found" });
        return;
    }
    res.json({ deleted: true });
});

export default router;
