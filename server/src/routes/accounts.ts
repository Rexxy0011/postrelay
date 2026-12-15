import { Router } from "express";
import { z } from "zod";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { getPlanLimits } from "../config/plans.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
    getPublisherCapabilities,
    getZernioOAuthConnectUrl,
    listZernioConnectedAccounts,
    type PlatformId,
} from "../services/publisher/adapter.js";

const router = Router();
router.use(requireAuth);

const createAccountSchema = z.object({
    platform: z.enum(["twitter", "linkedin", "facebook", "instagram"]),
    handle: z.string().trim().min(2, "Account handle is required").max(60),
    displayName: z.string().trim().min(1).max(80).optional(),
    externalAccountId: z.string().trim().min(1).max(160).optional(),
    accessToken: z.string().trim().min(1).max(2048).optional(),
});

const updateAccountSchema = z.object({
    status: z.enum(["connected", "paused"]).optional(),
    handle: z.string().trim().min(2).max(60).optional(),
    displayName: z.string().trim().min(1).max(80).optional(),
    externalAccountId: z.string().trim().min(1).max(160).optional(),
    accessToken: z.string().trim().min(1).max(2048).optional(),
});

interface RawAccount {
    id: string;
    user_id: string;
    platform: PlatformId;
    handle: string;
    display_name: string;
    external_account_id: string | null;
    access_token?: string | null;
    status: string;
    created_at: string;
    updated_at: string;
}

function serializeAccount(row: RawAccount) {
    return {
        id: row.id,
        platform: row.platform,
        handle: row.handle,
        display_name: row.display_name,
        external_account_id: row.external_account_id,
        has_access_token: Boolean(row.access_token),
        status: row.status,
        created_at: row.created_at,
        updated_at: row.updated_at,
    };
}

router.get("/", (req: AuthedRequest, res) => {
    const rows = db
        .prepare("SELECT * FROM social_accounts WHERE user_id = ? ORDER BY created_at DESC")
        .all(req.user!.id) as RawAccount[];
    res.json({
        accounts: rows.map(serializeAccount),
        capabilities: getPublisherCapabilities(),
    });
});

// Start real OAuth connection via Zernio (requires ZERNIO_API_KEY in server/.env)
router.get("/oauth/zernio/:platform", async (req: AuthedRequest, res) => {
    const platform = String(req.params.platform || "").toLowerCase() as PlatformId;
    if (!["twitter", "linkedin", "facebook", "instagram"].includes(platform)) {
        res.status(400).json({ error: "Unsupported platform for OAuth connect" });
        return;
    }

    try {
        const originHeader = req.headers.origin;
        const appOrigin =
            typeof originHeader === "string" && originHeader.startsWith("http")
                ? originHeader
                : process.env.PUBLIC_APP_URL || "http://localhost:5177";

        const redirectUrl = `${appOrigin}/dashboard/accounts?oauth=connected&platform=${platform}`;
        const result = await getZernioOAuthConnectUrl({ platform, redirectUrl });
        res.json(result);
    } catch (err) {
        res.status(400).json({
            error: err instanceof Error ? err.message : "Could not start OAuth connection flow",
        });
    }
});

// Sync all live connected social accounts from Zernio into this workspace
router.post("/sync-zernio", async (req: AuthedRequest, res) => {
    try {
        const remote = await listZernioConnectedAccounts();
        const userId = req.user!.id;
        const now = nowIso();
        let syncedCount = 0;

        for (const item of remote) {
            const existing = db
                .prepare("SELECT id FROM social_accounts WHERE user_id = ? AND external_account_id = ?")
                .get(userId, item.externalId) as { id: string } | undefined;

            if (existing) {
                db.prepare(`
                    UPDATE social_accounts
                    SET handle = ?, display_name = ?, status = ?, updated_at = ?
                    WHERE id = ? AND user_id = ?
                `).run(item.handle, item.displayName, item.status, now, existing.id, userId);
            } else {
                db.prepare(`
                    INSERT INTO social_accounts (id, user_id, platform, handle, display_name, external_account_id, status, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `).run(
                    newId(),
                    userId,
                    item.platform,
                    item.handle,
                    item.displayName,
                    item.externalId,
                    item.status,
                    now,
                    now
                );
            }
            syncedCount += 1;
        }

        if (syncedCount > 0) {
            logActivity({
                userId,
                actionType: "ACCOUNTS_SYNCED",
                description: `Synced ${syncedCount} connected social account${syncedCount === 1 ? "" : "s"}`,
            });
        }

        const rows = db
            .prepare("SELECT * FROM social_accounts WHERE user_id = ? ORDER BY created_at DESC")
            .all(userId) as RawAccount[];
        res.json({ syncedCount, accounts: rows.map(serializeAccount) });
    } catch (err) {
        res.status(400).json({
            error: err instanceof Error ? err.message : "Could not sync connected channels",
        });
    }
});

router.post("/", (req: AuthedRequest, res) => {
    const parsed = createAccountSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    const { platform, handle, displayName, externalAccountId, accessToken } = parsed.data;
    const userId = req.user!.id;
    const limits = getPlanLimits(req.user!.plan);

    if (limits.maxChannels !== null) {
        const countRow = db
            .prepare("SELECT COUNT(*) as total FROM social_accounts WHERE user_id = ?")
            .get(userId) as { total: number };
        if (countRow.total >= limits.maxChannels) {
            res.status(403).json({
                error: `Starter (Free) includes up to ${limits.maxChannels} connected channels. Upgrade to Pro in Settings for unlimited channels.`,
            });
            return;
        }
    }

    const existing = db
        .prepare("SELECT id FROM social_accounts WHERE user_id = ? AND platform = ? AND lower(handle) = lower(?)")
        .get(userId, platform, handle);
    if (existing) {
        res.status(409).json({ error: `Account ${handle} is already connected on ${platform}` });
        return;
    }

    const id = newId();
    const now = nowIso();
    const finalDisplay = displayName || handle.replace(/^@/, "");
    const externalId = externalAccountId || `ext_${platform}_${id.slice(0, 8)}`;

    db.prepare(`
        INSERT INTO social_accounts (id, user_id, platform, handle, display_name, external_account_id, access_token, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'connected', ?, ?)
    `).run(id, userId, platform, handle, finalDisplay, externalId, accessToken ?? null, now, now);

    logActivity({
        userId,
        actionType: "ACCOUNT_CONNECTED",
        description: `Connected ${platform} account ${handle}`,
    });

    const account = db.prepare("SELECT * FROM social_accounts WHERE id = ?").get(id) as RawAccount;
    res.status(201).json({ account: serializeAccount(account) });
});

router.patch("/:id", (req: AuthedRequest, res) => {
    const parsed = updateAccountSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid input" });
        return;
    }

    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT * FROM social_accounts WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as RawAccount | undefined;

    if (!existing) {
        res.status(404).json({ error: "Account not found" });
        return;
    }

    const nextStatus = parsed.data.status ?? existing.status;
    const nextHandle = parsed.data.handle ?? existing.handle;
    const nextDisplay = parsed.data.displayName ?? existing.display_name;
    const nextExternalId = parsed.data.externalAccountId ?? existing.external_account_id;
    const nextAccessToken = parsed.data.accessToken ?? existing.access_token ?? null;

    db.prepare(`
        UPDATE social_accounts
        SET status = ?, handle = ?, display_name = ?, external_account_id = ?, access_token = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
    `).run(nextStatus, nextHandle, nextDisplay, nextExternalId, nextAccessToken, nowIso(), existing.id, userId);

    const account = db.prepare("SELECT * FROM social_accounts WHERE id = ?").get(existing.id) as RawAccount;
    res.json({ account: serializeAccount(account) });
});

router.delete("/:id", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const existing = db
        .prepare("SELECT id, platform, handle FROM social_accounts WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as { id: string; platform: string; handle: string } | undefined;

    if (!existing) {
        res.status(404).json({ error: "Account not found" });
        return;
    }

    db.prepare("DELETE FROM social_accounts WHERE id = ? AND user_id = ?").run(existing.id, userId);
    logActivity({
        userId,
        actionType: "ACCOUNT_DISCONNECTED",
        description: `Disconnected ${existing.platform} account ${existing.handle}`,
    });
    res.json({ deleted: true });
});

export default router;
