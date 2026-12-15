import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { getUserById, requireAuth, signToken, type AuthedRequest } from "../middleware/auth.js";
import { verifyFirebaseIdToken } from "../services/firebaseAuth.js";
import { ensureDemoWorkspace } from "../db/seed.js";

const router = Router();

const registerSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
    password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

const loginSchema = z.object({
    email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
    password: z.string().min(1, "Password is required"),
});

const profileSchema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    timezone: z.string().trim().min(2).max(60).optional(),
    plan: z.enum(["starter", "pro", "agency"]).optional(),
    brandVoice: z.string().trim().min(3).max(400).optional(),
    topicBank: z.string().trim().min(3).max(600).optional(),
    weeklyGoal: z.number().int().min(1).max(21).optional(),
});

const PLAN_LIMITS: Record<"starter" | "pro" | "agency", number> = {
    starter: 25,
    pro: 200,
    agency: 2000,
};

router.post("/register", (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    const { name, email, password } = parsed.data;
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
        res.status(409).json({ error: "An account with this email already exists" });
        return;
    }

    const id = newId();
    const passwordHash = bcrypt.hashSync(password, 10);
    db.prepare(`
        INSERT INTO users (id, name, email, password_hash, plan, ai_credits_used, ai_credits_limit, timezone, brand_voice, created_at)
        VALUES (?, ?, ?, ?, 'starter', 0, 25, 'UTC', ?, ?)
    `).run(id, name, email, passwordHash, "Clear, warm, and direct. Practical insights without the hype.", nowIso());

    logActivity({
        userId: id,
        actionType: "WORKSPACE_CREATED",
        description: "Created PostRelay workspace",
    });

    const user = getUserById(id);
    const token = signToken(id);
    res.status(201).json({ token, user });
});

router.post("/login", (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    const { email, password } = parsed.data;
    const row = db
        .prepare("SELECT id, password_hash FROM users WHERE email = ?")
        .get(email) as { id: string; password_hash: string } | undefined;

    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
        res.status(401).json({ error: "Invalid email or password" });
        return;
    }

    const user = getUserById(row.id);
    const token = signToken(row.id);
    res.json({ token, user });
});

router.post("/demo", (_req, res) => {
    const userId = ensureDemoWorkspace();
    const user = getUserById(userId);
    const token = signToken(userId);
    res.json({ token, user });
});

const firebaseAuthSchema = z.object({
    idToken: z.string().min(20, "Missing Firebase ID token"),
    displayName: z.string().trim().min(1).max(80).optional(),
});

router.post("/firebase", async (req, res) => {
    const parsed = firebaseAuthSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid Firebase auth payload" });
        return;
    }

    try {
        const verified = await verifyFirebaseIdToken(parsed.data.idToken);
        const preferredName = parsed.data.displayName || verified.name;

        const existing = db
            .prepare("SELECT id, name, photo_url FROM users WHERE firebase_uid = ? OR email = ?")
            .get(verified.uid, verified.email) as { id: string; name: string; photo_url: string | null } | undefined;

        let userId: string;
        if (existing) {
            userId = existing.id;
            db.prepare(
                `UPDATE users
                 SET firebase_uid = ?, photo_url = COALESCE(?, photo_url), name = CASE WHEN ? != '' THEN ? ELSE name END
                 WHERE id = ?`
            ).run(
                verified.uid,
                verified.picture,
                parsed.data.displayName || "",
                preferredName,
                userId
            );
        } else {
            userId = newId();
            const randomSecret = crypto.randomBytes(32).toString("hex");
            const passwordHash = bcrypt.hashSync(randomSecret, 10);
            db.prepare(`
                INSERT INTO users (id, name, email, password_hash, plan, ai_credits_used, ai_credits_limit, timezone, brand_voice, firebase_uid, photo_url, created_at)
                VALUES (?, ?, ?, ?, 'starter', 0, 25, 'UTC', ?, ?, ?, ?)
            `).run(
                userId,
                preferredName,
                verified.email,
                passwordHash,
                "Clear, warm, and direct. Practical insights without the hype.",
                verified.uid,
                verified.picture,
                nowIso()
            );

            logActivity({
                userId,
                actionType: "WORKSPACE_CREATED",
                description: "Signed up with Firebase Authentication",
            });
        }

        const user = getUserById(userId);
        const token = signToken(userId);
        res.json({ token, user });
    } catch (err) {
        console.warn("[FirebaseAuth] Token verification failed:", err instanceof Error ? err.message : err);
        res.status(401).json({ error: "Firebase session verification failed. Please sign in again." });
    }
});

router.get("/me", requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
});

router.patch("/profile", requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    const userId = req.user!.id;
    const nextName = parsed.data.name ?? req.user!.name;
    const nextTimezone = parsed.data.timezone ?? req.user!.timezone;
    const nextPlan = parsed.data.plan ?? req.user!.plan;
    const nextBrandVoice = parsed.data.brandVoice ?? req.user!.brand_voice;
    const nextTopicBank = parsed.data.topicBank ?? req.user!.topic_bank;
    const nextWeeklyGoal = parsed.data.weeklyGoal ?? req.user!.weekly_goal ?? 5;
    const nextLimit = PLAN_LIMITS[nextPlan];

    db.prepare(`
        UPDATE users
        SET name = ?, timezone = ?, plan = ?, ai_credits_limit = ?, brand_voice = ?, topic_bank = ?, weekly_goal = ?
        WHERE id = ?
    `).run(nextName, nextTimezone, nextPlan, nextLimit, nextBrandVoice, nextTopicBank, nextWeeklyGoal, userId);

    if (parsed.data.plan && parsed.data.plan !== req.user!.plan) {
        logActivity({
            userId,
            actionType: "PLAN_UPDATED",
            description: `Switched workspace plan to ${nextPlan.toUpperCase()}`,
        });
    } else if (parsed.data.brandVoice !== undefined || parsed.data.topicBank !== undefined) {
        logActivity({
            userId,
            actionType: "BRAND_VOICE_UPDATED",
            description: "Updated Brand Voice DNA and Autopilot topic bank",
        });
    }

    const user = getUserById(userId);
    res.json({ user });
});

export default router;
