import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const createIdeaSchema = z.object({
    title: z.string().trim().min(2, "Add a short title for your idea").max(160),
    body: z.string().trim().max(2500).optional().default(""),
    tag: z.string().trim().max(40).optional().default("General"),
    status: z.enum(["unassigned", "todo", "ready"]).optional().default("unassigned"),
    mediaUrl: z.string().trim().nullable().optional(),
});

const updateIdeaSchema = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    body: z.string().trim().max(2500).optional(),
    tag: z.string().trim().max(40).optional(),
    status: z.enum(["unassigned", "todo", "ready"]).optional(),
    mediaUrl: z.string().trim().nullable().optional(),
});

interface RawIdea {
    id: string;
    user_id: string;
    title: string;
    body: string;
    tag: string;
    status: "unassigned" | "todo" | "ready";
    media_url: string | null;
    created_at: string;
    updated_at: string;
}

function serializeIdea(r: RawIdea) {
    return {
        id: r.id,
        title: r.title,
        body: r.body,
        tag: r.tag,
        status: r.status,
        mediaUrl: r.media_url,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
    };
}

function seedDefaultIdeasIfDemo(userId: string, email: string) {
    if (email !== "demo@postrelay.app") return;
    const count = (db.prepare("SELECT COUNT(*) as c FROM ideas WHERE user_id = ?").get(userId) as { c: number }).c;
    if (count > 0) return;

    const now = nowIso();
    const stmt = db.prepare(`
        INSERT INTO ideas (id, user_id, title, body, tag, status, media_url, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
        newId(),
        userId,
        "How we cut social scheduling time to 20 minutes",
        "Walk through our Monday morning batching ritual: capture raw ideas all week, run 1-to-Many Platform Remix, and let Calendar Gap Autopilot catch quiet days.",
        "Tips",
        "ready",
        "/samples/img-1.jpg",
        now,
        now
    );
    stmt.run(
        newId(),
        userId,
        "Behind-the-scenes: flat pricing vs. per-channel tools",
        "Quick transparent breakdown showing why charging per social profile punishes creators who grow onto LinkedIn, Instagram, and X.",
        "Launch",
        "todo",
        "/samples/img-4.jpg",
        now,
        now
    );
    stmt.run(
        newId(),
        userId,
        "Customer spotlight: instant Auto-Engage replies during launches",
        "Share a short story of how keyword rules answered 40+ pricing and link comments in under 5 seconds during launch day.",
        "Story",
        "unassigned",
        null,
        now,
        now
    );
}

router.get("/", (req: AuthedRequest, res) => {
    const user = req.user!;
    seedDefaultIdeasIfDemo(user.id, user.email);

    const rows = db
        .prepare("SELECT * FROM ideas WHERE user_id = ? ORDER BY updated_at DESC")
        .all(user.id) as RawIdea[];

    res.json({ ideas: rows.map(serializeIdea) });
});

router.post("/", (req: AuthedRequest, res) => {
    const parsed = createIdeaSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid idea" });
        return;
    }

    const userId = req.user!.id;
    const id = newId();
    const now = nowIso();

    db.prepare(`
        INSERT INTO ideas (id, user_id, title, body, tag, status, media_url, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        id,
        userId,
        parsed.data.title,
        parsed.data.body,
        parsed.data.tag,
        parsed.data.status,
        parsed.data.mediaUrl ?? null,
        now,
        now
    );

    logActivity({
        userId,
        actionType: "IDEA_CAPTURED",
        description: `Captured content idea: "${parsed.data.title}"`,
    });

    const row = db.prepare("SELECT * FROM ideas WHERE id = ?").get(id) as RawIdea;
    res.status(201).json({ idea: serializeIdea(row) });
});

router.patch("/:id", (req: AuthedRequest, res) => {
    const parsed = updateIdeaSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid update" });
        return;
    }

    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT * FROM ideas WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as RawIdea | undefined;
    if (!existing) {
        res.status(404).json({ error: "Idea not found" });
        return;
    }

    db.prepare(`
        UPDATE ideas
        SET title = ?, body = ?, tag = ?, status = ?, media_url = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
    `).run(
        parsed.data.title ?? existing.title,
        parsed.data.body ?? existing.body,
        parsed.data.tag ?? existing.tag,
        parsed.data.status ?? existing.status,
        parsed.data.mediaUrl !== undefined ? parsed.data.mediaUrl : existing.media_url,
        nowIso(),
        existing.id,
        userId
    );

    const updated = db.prepare("SELECT * FROM ideas WHERE id = ?").get(existing.id) as RawIdea;
    res.json({ idea: serializeIdea(updated) });
});

router.delete("/:id", (req: AuthedRequest, res) => {
    const result = db.prepare("DELETE FROM ideas WHERE id = ? AND user_id = ?").run(req.params.id, req.user!.id);
    if (result.changes === 0) {
        res.status(404).json({ error: "Idea not found" });
        return;
    }
    res.json({ deleted: true });
});

export default router;
