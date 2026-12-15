import Database from "better-sqlite3";
import crypto from "node:crypto";
import { env } from "../config/env.js";

export const db: Database.Database = new Database(env.dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function initDatabase() {
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            plan TEXT NOT NULL DEFAULT 'starter',
            ai_credits_used INTEGER NOT NULL DEFAULT 0,
            ai_credits_limit INTEGER NOT NULL DEFAULT 25,
            timezone TEXT NOT NULL DEFAULT 'UTC',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS social_accounts (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            platform TEXT NOT NULL,
            handle TEXT NOT NULL,
            display_name TEXT NOT NULL,
            external_account_id TEXT,
            status TEXT NOT NULL DEFAULT 'connected',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS posts (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            content TEXT NOT NULL,
            platforms_json TEXT NOT NULL,
            media_url TEXT,
            media_type TEXT,
            scheduled_for TEXT,
            published_at TEXT,
            status TEXT NOT NULL DEFAULT 'draft',
            error_message TEXT,
            publish_results_json TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ai_generations (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            prompt TEXT NOT NULL,
            content TEXT NOT NULL,
            hashtags_json TEXT NOT NULL DEFAULT '[]',
            media_url TEXT,
            media_type TEXT,
            tone TEXT NOT NULL DEFAULT 'Professional',
            provider_mode TEXT NOT NULL DEFAULT 'fallback',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ai_rules (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            platform TEXT NOT NULL,
            trigger_type TEXT NOT NULL DEFAULT 'comment',
            keywords TEXT NOT NULL DEFAULT '',
            reply_tone TEXT NOT NULL DEFAULT 'Friendly',
            instructions TEXT NOT NULL DEFAULT '',
            is_active INTEGER NOT NULL DEFAULT 1,
            triggered_count INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS activities (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            action_type TEXT NOT NULL,
            description TEXT NOT NULL,
            related_post_id TEXT,
            metadata_json TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (related_post_id) REFERENCES posts(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS ideas (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            body TEXT NOT NULL DEFAULT '',
            tag TEXT NOT NULL DEFAULT 'General',
            status TEXT NOT NULL DEFAULT 'unassigned',
            media_url TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS billing_invoices (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            plan TEXT NOT NULL,
            billing_cycle TEXT NOT NULL DEFAULT 'monthly',
            amount_usd REAL NOT NULL,
            currency TEXT NOT NULL DEFAULT 'USD',
            crypto_currency TEXT,
            status TEXT NOT NULL DEFAULT 'pending',
            external_id TEXT,
            checkout_url TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            paid_at TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS job_runs (
            id TEXT PRIMARY KEY,
            post_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            status TEXT NOT NULL,
            attempt INTEGER NOT NULL DEFAULT 1,
            max_attempts INTEGER NOT NULL DEFAULT 3,
            next_retry_at TEXT,
            error_message TEXT,
            provider TEXT NOT NULL DEFAULT 'sqlite-retry-worker',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS newsletter_subscribers (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            source TEXT NOT NULL DEFAULT 'landing_footer',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS preflight_runs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            draft_content TEXT NOT NULL,
            platforms_json TEXT NOT NULL,
            overall_score INTEGER NOT NULL,
            scores_json TEXT NOT NULL,
            verdict TEXT NOT NULL,
            weak_line TEXT NOT NULL,
            why_it_hurts TEXT NOT NULL,
            personas_json TEXT NOT NULL,
            improved_draft TEXT NOT NULL,
            provider_mode TEXT NOT NULL DEFAULT 'fallback',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_posts_user_status ON posts(user_id, status);
        CREATE INDEX IF NOT EXISTS idx_posts_scheduled ON posts(status, scheduled_for);
        CREATE INDEX IF NOT EXISTS idx_accounts_user ON social_accounts(user_id);
        CREATE INDEX IF NOT EXISTS idx_activities_user_created ON activities(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ideas_user_status ON ideas(user_id, status);
        CREATE INDEX IF NOT EXISTS idx_invoices_user_created ON billing_invoices(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_job_runs_post ON job_runs(post_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_job_runs_user ON job_runs(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_preflight_user_created ON preflight_runs(user_id, created_at DESC);
    `);

    // Idempotent column migrations for existing databases
    const ensureColumn = (table: string, column: string, definition: string) => {
        const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
        if (!cols.some((c) => c.name === column)) {
            db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
        }
    };

    ensureColumn(
        "users",
        "brand_voice",
        "TEXT NOT NULL DEFAULT 'Clear, warm, and direct. Practical insights without the hype.'"
    );
    ensureColumn(
        "users",
        "topic_bank",
        "TEXT NOT NULL DEFAULT 'Product updates, Behind-the-scenes workflow tips, Creator productivity, Customer stories'"
    );
    ensureColumn("users", "firebase_uid", "TEXT");
    ensureColumn("users", "photo_url", "TEXT");
    ensureColumn("users", "weekly_goal", "INTEGER NOT NULL DEFAULT 5");
    ensureColumn("posts", "media_urls_json", "TEXT");
    ensureColumn("posts", "is_evergreen", "INTEGER NOT NULL DEFAULT 0");
    ensureColumn("posts", "recycle_interval_days", "INTEGER NOT NULL DEFAULT 14");
    ensureColumn("posts", "recycled_from_id", "TEXT");
    ensureColumn("posts", "retry_count", "INTEGER NOT NULL DEFAULT 0");
    ensureColumn("posts", "max_retries", "INTEGER NOT NULL DEFAULT 3");
    ensureColumn("posts", "next_retry_at", "TEXT");
    ensureColumn("social_accounts", "access_token", "TEXT");
    ensureColumn("ai_rules", "post_id", "TEXT");

    // Clean any legacy em-dashes in older local SQLite brand_voice rows
    db.prepare("UPDATE users SET brand_voice = REPLACE(brand_voice, ?, ?) WHERE brand_voice LIKE ?").run(
        " — ",
        ". ",
        "%—%"
    );
}

export function newId(): string {
    return crypto.randomUUID();
}

export function nowIso(): string {
    return new Date().toISOString();
}

export function logActivity(params: {
    userId: string;
    actionType: string;
    description: string;
    relatedPostId?: string | null;
    metadata?: Record<string, unknown> | null;
}) {
    const stmt = db.prepare(`
        INSERT INTO activities (id, user_id, action_type, description, related_post_id, metadata_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
        newId(),
        params.userId,
        params.actionType,
        params.description,
        params.relatedPostId ?? null,
        params.metadata ? JSON.stringify(params.metadata) : null,
        nowIso()
    );
}
