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
    keywords: z.string().trim().max(240).default(""),
    replyTone: z.string().trim().default("Friendly"),
    instructions: z.string().trim().max(500).default(""),
});

const updateRuleSchema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    keywords: z.string().trim().max(240).optional(),
    replyTone: z.string().trim().optional(),
    instructions: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional(),
});

interface RawRule {
    id: string;
    name: string;
    platform: string;
    trigger_type: string;
    keywords: string;
    reply_tone: string;
    instructions: string;
    is_active: number;
    triggered_count: number;
    created_at: string;
}

function serializeRule(r: RawRule) {
    return {
        id: r.id,
        name: r.name,
        platform: r.platform,
        triggerType: r.trigger_type,
        keywords: r.keywords,
        replyTone: r.reply_tone,
        instructions: r.instructions,
        isActive: Boolean(r.is_active),
        triggeredCount: r.triggered_count,
        createdAt: r.created_at,
    };
}

router.get("/", (req: AuthedRequest, res) => {
    const rows = db
        .prepare("SELECT * FROM ai_rules WHERE user_id = ? ORDER BY created_at DESC")
        .all(req.user!.id) as RawRule[];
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

    const id = newId();
    const { name, platform, triggerType, keywords, replyTone, instructions } = parsed.data;
    db.prepare(`
        INSERT INTO ai_rules (id, user_id, name, platform, trigger_type, keywords, reply_tone, instructions, is_active, triggered_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)
    `).run(id, req.user!.id, name, platform, triggerType, keywords, replyTone, instructions, nowIso());

    logActivity({
        userId: req.user!.id,
        actionType: "AI_RULE_CREATED",
        description: `Created AI auto-engage rule '${name}' for ${platform}`,
    });

    const created = db.prepare("SELECT * FROM ai_rules WHERE id = ?").get(id) as RawRule;
    res.status(201).json({ rule: serializeRule(created) });
});

router.patch("/:id", (req: AuthedRequest, res) => {
    const parsed = updateRuleSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update" });
        return;
    }

    const existing = db
        .prepare("SELECT * FROM ai_rules WHERE id = ? AND user_id = ?")
        .get(req.params.id, req.user!.id) as RawRule | undefined;

    if (!existing) {
        res.status(404).json({ error: "Rule not found" });
        return;
    }

    db.prepare(`
        UPDATE ai_rules
        SET name = ?, keywords = ?, reply_tone = ?, instructions = ?, is_active = ?
        WHERE id = ? AND user_id = ?
    `).run(
        parsed.data.name ?? existing.name,
        parsed.data.keywords ?? existing.keywords,
        parsed.data.replyTone ?? existing.reply_tone,
        parsed.data.instructions ?? existing.instructions,
        parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : existing.is_active,
        existing.id,
        req.user!.id
    );

    const updated = db.prepare("SELECT * FROM ai_rules WHERE id = ?").get(existing.id) as RawRule;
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
