import { Router } from "express";
import { z } from "zod";
import { db, newId, nowIso } from "../db/database.js";

const router = Router();

const subscribeSchema = z.object({
    email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
    source: z.string().trim().max(60).optional().default("landing_newsletter"),
});

router.post("/subscribe", (req, res) => {
    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid email address" });
        return;
    }

    const { email, source } = parsed.data;
    const existing = db
        .prepare("SELECT id, created_at FROM newsletter_subscribers WHERE email = ?")
        .get(email) as { id: string; created_at: string } | undefined;

    if (existing) {
        res.json({ subscribed: true, alreadySubscribed: true, email });
        return;
    }

    db.prepare(`
        INSERT INTO newsletter_subscribers (id, email, source, created_at)
        VALUES (?, ?, ?, ?)
    `).run(newId(), email, source, nowIso());

    res.status(201).json({ subscribed: true, alreadySubscribed: false, email });
});

export default router;
