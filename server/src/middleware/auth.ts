import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { db } from "../db/database.js";

const JWT_SECRET = process.env.JWT_SECRET || "postrelay-local-dev-secret-change-me";

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    plan: "starter" | "pro" | "agency";
    ai_credits_used: number;
    ai_credits_limit: number;
    timezone: string;
    brand_voice: string;
    topic_bank: string;
    firebase_uid?: string | null;
    photo_url?: string | null;
    weekly_goal?: number;
    created_at: string;
}

export interface AuthedRequest extends Request {
    user?: AuthUser;
}

export function signToken(userId: string): string {
    return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "14d" });
}

export function getUserById(userId: string): AuthUser | undefined {
    const row = db
        .prepare(
            `SELECT id, name, email, plan, ai_credits_used, ai_credits_limit, timezone, brand_voice, topic_bank, firebase_uid, photo_url, weekly_goal, created_at
             FROM users WHERE id = ?`
        )
        .get(userId) as AuthUser | undefined;
    return row;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        res.status(401).json({ error: "Authentication required" });
        return;
    }

    const token = header.slice(7).trim();
    try {
        const payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
        if (!payload.sub) {
            res.status(401).json({ error: "Invalid token" });
            return;
        }
        const user = getUserById(payload.sub);
        if (!user) {
            res.status(401).json({ error: "User not found" });
            return;
        }
        req.user = user;
        next();
    } catch {
        res.status(401).json({ error: "Invalid or expired token" });
    }
}
