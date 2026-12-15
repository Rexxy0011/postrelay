import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { isPaidPlan } from "../config/plans.js";
import { getUserById, requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
    draftGapFillPost,
    generateAutoReply,
    generatePostContent,
    remixPostAcrossPlatforms,
    runAudienceFocusGroup,
    suggestHashtags,
} from "../services/ai.js";

const router = Router();
router.use(requireAuth);

const generateSchema = z.object({
    prompt: z.string().trim().min(3, "Describe what you want to post about").max(1000),
    tone: z.string().trim().default("Professional"),
    platforms: z.array(z.string()).default(["twitter", "linkedin"]),
    includeImage: z.boolean().default(false),
});

const hashtagsSchema = z.object({
    topic: z.string().trim().min(2).max(1000),
    platforms: z.array(z.string()).default([]),
});

const replyPreviewSchema = z.object({
    ruleId: z.string().optional(),
    postId: z.string().nullable().optional(),
    commentText: z.string().trim().min(2, "Enter a sample comment to test"),
    platform: z.string().default("instagram"),
    tone: z.string().default("Friendly"),
    instructions: z.string().default(""),
});

router.get("/generations", (req: AuthedRequest, res) => {
    const rows = db
        .prepare("SELECT * FROM ai_generations WHERE user_id = ? ORDER BY created_at DESC LIMIT 50")
        .all(req.user!.id) as Array<{
        id: string;
        prompt: string;
        content: string;
        hashtags_json: string;
        media_url: string | null;
        media_type: string | null;
        tone: string;
        provider_mode: string;
        created_at: string;
    }>;

    res.json({
        generations: rows.map((r) => ({
            id: r.id,
            prompt: r.prompt,
            content: r.content,
            hashtags: JSON.parse(r.hashtags_json) as string[],
            mediaUrl: r.media_url,
            mediaType: r.media_type,
            tone: r.tone,
            providerMode: r.provider_mode,
            createdAt: r.created_at,
        })),
    });
});

router.post("/generate", async (req: AuthedRequest, res) => {
    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid AI prompt" });
        return;
    }

    const user = req.user!;
    const creditCost = parsed.data.includeImage ? 2 : 1;
    if (user.ai_credits_used + creditCost > user.ai_credits_limit) {
        res.status(403).json({
            error: "AI credit limit reached for your current plan. Upgrade your plan in Settings to continue.",
        });
        return;
    }

    const generated = await generatePostContent({
        ...parsed.data,
        brandVoice: user.brand_voice,
    });
    const actualCreditCost = parsed.data.includeImage && generated.mediaUrl ? 2 : 1;
    const id = newId();
    const createdAt = nowIso();

    db.prepare(`
        INSERT INTO ai_generations (id, user_id, prompt, content, hashtags_json, media_url, media_type, tone, provider_mode, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        user.id,
        parsed.data.prompt,
        generated.content,
        JSON.stringify(generated.hashtags),
        generated.mediaUrl,
        generated.mediaType,
        parsed.data.tone,
        generated.providerMode,
        createdAt
    );

    db.prepare("UPDATE users SET ai_credits_used = ai_credits_used + ? WHERE id = ?").run(actualCreditCost, user.id);

    logActivity({
        userId: user.id,
        actionType: "AI_GENERATED",
        description: `Generated AI post (${parsed.data.tone} tone${generated.mediaUrl ? " + image" : ""})`,
        metadata: { providerMode: generated.providerMode, modelUsed: generated.modelUsed },
    });

    const updatedUser = getUserById(user.id);
    res.status(201).json({
        generation: {
            id,
            prompt: parsed.data.prompt,
            content: generated.content,
            hashtags: generated.hashtags,
            mediaUrl: generated.mediaUrl,
            mediaType: generated.mediaType,
            tone: parsed.data.tone,
            providerMode: generated.providerMode,
            modelUsed: generated.modelUsed ?? null,
            imageNotice: generated.imageNotice ?? null,
            createdAt,
        },
        user: updatedUser,
    });
});

router.post("/hashtags", async (req: AuthedRequest, res) => {
    const parsed = hashtagsSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: "Provide post text or topic for hashtag suggestions" });
        return;
    }

    const result = await suggestHashtags(parsed.data.topic, parsed.data.platforms);
    res.json(result);
});

router.post("/reply-preview", async (req: AuthedRequest, res) => {
    const parsed = replyPreviewSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    let targetPostId = parsed.data.postId ?? null;
    if (!targetPostId && parsed.data.ruleId) {
        const ruleRow = db
            .prepare("SELECT post_id FROM ai_rules WHERE id = ? AND user_id = ?")
            .get(parsed.data.ruleId, req.user!.id) as { post_id: string | null } | undefined;
        targetPostId = ruleRow?.post_id ?? null;
    }

    let postContent: string | null = null;
    if (targetPostId) {
        const postRow = db
            .prepare("SELECT content FROM posts WHERE id = ? AND user_id = ?")
            .get(targetPostId, req.user!.id) as { content: string } | undefined;
        postContent = postRow?.content ?? null;
    }

    const result = await generateAutoReply({
        commentText: parsed.data.commentText,
        platform: parsed.data.platform,
        tone: parsed.data.tone,
        instructions: parsed.data.instructions,
        postContent,
        brandVoice: req.user!.brand_voice,
    });

    if (parsed.data.ruleId) {
        db.prepare("UPDATE ai_rules SET triggered_count = triggered_count + 1 WHERE id = ? AND user_id = ?").run(
            parsed.data.ruleId,
            req.user!.id
        );
        logActivity({
            userId: req.user!.id,
            actionType: "AI_RULE_TRIGGERED",
            description: `Tested AI auto-reply on ${parsed.data.platform}`,
            relatedPostId: targetPostId,
        });
    }

    res.json({ ...result, linkedPostUsed: Boolean(postContent) });
});

router.delete("/generations/:id", (req: AuthedRequest, res) => {
    const result = db
        .prepare("DELETE FROM ai_generations WHERE id = ? AND user_id = ?")
        .run(req.params.id, req.user!.id);
    if (result.changes === 0) {
        res.status(404).json({ error: "Generation not found" });
        return;
    }
    res.json({ deleted: true });
});

const remixSchema = z.object({
    prompt: z.string().trim().min(3, "Enter a rough idea or note to remix").max(1200),
    tone: z.string().trim().default("Professional"),
    platforms: z.array(z.enum(["twitter", "linkedin", "facebook", "instagram"])).min(1),
});

router.post("/remix", async (req: AuthedRequest, res) => {
    const parsed = remixSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid remix input" });
        return;
    }

    const user = req.user!;
    if (!isPaidPlan(user.plan)) {
        res.status(403).json({
            error: "1-to-Many Platform Remix requires PostRelay Pro or Studio. Upgrade in Settings to unlock.",
        });
        return;
    }
    if (user.ai_credits_used + 1 > user.ai_credits_limit) {
        res.status(403).json({
            error: "AI credit limit reached for your current plan. Upgrade in Settings to continue.",
        });
        return;
    }

    const result = await remixPostAcrossPlatforms({
        prompt: parsed.data.prompt,
        tone: parsed.data.tone,
        platforms: parsed.data.platforms,
        brandVoice: user.brand_voice,
    });

    db.prepare("UPDATE users SET ai_credits_used = ai_credits_used + 1 WHERE id = ?").run(user.id);

    logActivity({
        userId: user.id,
        actionType: "AI_REMIXED",
        description: `Remixed 1 idea into ${result.variants.length} platform-native drafts (${parsed.data.platforms.join(", ")})`,
        metadata: { providerMode: result.providerMode, platforms: parsed.data.platforms },
    });

    const updatedUser = getUserById(user.id);
    res.status(201).json({
        variants: result.variants,
        providerMode: result.providerMode,
        user: updatedUser,
    });
});

const fillGapSchema = z.object({
    dateIso: z.string().datetime({ offset: true }),
    platforms: z.array(z.enum(["twitter", "linkedin", "facebook", "instagram"])).min(1).default(["linkedin", "twitter"]),
    mode: z.enum(["draft", "schedule"]).default("schedule"),
});

router.post("/fill-gap", async (req: AuthedRequest, res) => {
    const parsed = fillGapSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid gap-fill request" });
        return;
    }

    const user = req.user!;
    if (!isPaidPlan(user.plan)) {
        res.status(403).json({
            error: "Calendar Gap Autopilot requires PostRelay Pro or Studio. Upgrade in Settings to unlock.",
        });
        return;
    }
    if (user.ai_credits_used + 1 > user.ai_credits_limit) {
        res.status(403).json({
            error: "AI credit limit reached for your current plan. Upgrade in Settings to continue.",
        });
        return;
    }

    const drafted = await draftGapFillPost({
        dateIso: parsed.data.dateIso,
        brandVoice: user.brand_voice,
        topicBank: user.topic_bank,
        platforms: parsed.data.platforms,
    });

    const postId = newId();
    const now = nowIso();
    const status = parsed.data.mode === "schedule" ? "scheduled" : "draft";

    db.prepare(`
        INSERT INTO posts (id, user_id, content, platforms_json, scheduled_for, status, is_evergreen, recycle_interval_days, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, 14, ?, ?)
    `).run(
        postId,
        user.id,
        drafted.content,
        JSON.stringify(parsed.data.platforms),
        parsed.data.dateIso,
        status,
        now,
        now
    );

    db.prepare("UPDATE users SET ai_credits_used = ai_credits_used + 1 WHERE id = ?").run(user.id);

    logActivity({
        userId: user.id,
        actionType: "GAP_AUTOFILLED",
        description: `Calendar Gap Autopilot queued "${drafted.topic}" for ${new Date(parsed.data.dateIso).toLocaleDateString()}`,
        relatedPostId: postId,
        metadata: { topic: drafted.topic, providerMode: drafted.providerMode },
    });

    const updatedUser = getUserById(user.id);
    res.status(201).json({
        post: {
            id: postId,
            content: drafted.content,
            platforms: parsed.data.platforms,
            mediaUrl: null,
            mediaType: null,
            scheduledFor: parsed.data.dateIso,
            publishedAt: null,
            status,
            errorMessage: null,
            publishResults: [],
            isEvergreen: false,
            recycleIntervalDays: 14,
            recycledFromId: null,
            createdAt: now,
            updatedAt: now,
        },
        topic: drafted.topic,
        providerMode: drafted.providerMode,
        user: updatedUser,
    });
});

const preflightSchema = z.object({
    content: z.string().trim().min(10, "Write at least a sentence before testing with the Audience Panel").max(5000),
    platforms: z.array(z.enum(["twitter", "linkedin", "facebook", "instagram"])).default(["linkedin", "twitter"]),
});

router.post("/preflight", async (req: AuthedRequest, res) => {
    const parsed = preflightSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid draft content" });
        return;
    }

    const user = req.user!;
    if (!isPaidPlan(user.plan)) {
        res.status(403).json({
            error: "Audience Focus Group Pre-Flight requires PostRelay Pro or Studio. Upgrade in Settings to unlock.",
        });
        return;
    }
    if (user.ai_credits_used + 1 > user.ai_credits_limit) {
        res.status(403).json({
            error: "AI credit limit reached for your current plan. Upgrade in Settings to continue.",
        });
        return;
    }

    const report = await runAudienceFocusGroup({
        content: parsed.data.content,
        platforms: parsed.data.platforms,
        brandVoice: user.brand_voice,
    });

    const id = newId();
    const createdAt = nowIso();
    db.prepare(`
        INSERT INTO preflight_runs (id, user_id, draft_content, platforms_json, overall_score, scores_json, verdict, weak_line, why_it_hurts, personas_json, improved_draft, provider_mode, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        user.id,
        parsed.data.content,
        JSON.stringify(parsed.data.platforms),
        report.overallScore,
        JSON.stringify(report.scores),
        report.verdict,
        report.weakLine,
        report.whyItHurts,
        JSON.stringify(report.personas),
        report.improvedDraft,
        report.providerMode,
        createdAt
    );

    db.prepare("UPDATE users SET ai_credits_used = ai_credits_used + 1 WHERE id = ?").run(user.id);

    logActivity({
        userId: user.id,
        actionType: "PREFLIGHT_SIMULATED",
        description: `Audience Focus Group scored draft ${report.overallScore}/100 (${report.verdict})`,
        metadata: { overallScore: report.overallScore, providerMode: report.providerMode },
    });

    const updatedUser = getUserById(user.id);
    res.status(201).json({
        report: {
            id,
            ...report,
            createdAt,
        },
        user: updatedUser,
    });
});

router.get("/preflight/history", (req: AuthedRequest, res) => {
    const rows = db
        .prepare("SELECT * FROM preflight_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10")
        .all(req.user!.id) as Array<{
        id: string;
        draft_content: string;
        platforms_json: string;
        overall_score: number;
        scores_json: string;
        verdict: string;
        weak_line: string;
        why_it_hurts: string;
        personas_json: string;
        improved_draft: string;
        provider_mode: string;
        created_at: string;
    }>;

    res.json({
        runs: rows.map((r) => ({
            id: r.id,
            draftContent: r.draft_content,
            platforms: JSON.parse(r.platforms_json) as string[],
            overallScore: r.overall_score,
            scores: JSON.parse(r.scores_json),
            verdict: r.verdict,
            weakLine: r.weak_line,
            whyItHurts: r.why_it_hurts,
            personas: JSON.parse(r.personas_json),
            improvedDraft: r.improved_draft,
            providerMode: r.provider_mode,
            createdAt: r.created_at,
        })),
    });
});

export default router;
