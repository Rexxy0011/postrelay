import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";

export type PlatformId = "twitter" | "linkedin" | "facebook" | "instagram";

export interface PublishablePost {
    id: string;
    content: string;
    mediaUrl?: string | null;
    mediaUrls?: string[];
    mediaType?: string | null;
}

export interface ConnectedAccount {
    id: string;
    platform: PlatformId;
    handle: string;
    display_name: string;
    external_account_id?: string | null;
    access_token?: string | null;
    status: string;
}

export interface PublishResult {
    platform: PlatformId;
    handle: string;
    externalId: string;
    url: string;
    publishedAt: string;
    provider: string;
}

export interface PublisherAdapter {
    readonly name: string;
    publish(post: PublishablePost, account: ConnectedAccount): Promise<PublishResult>;
}

const PLATFORM_URLS: Record<PlatformId, (handle: string, id: string) => string> = {
    twitter: (handle, id) => `https://x.com/${handle.replace(/^@/, "")}/status/${id}`,
    linkedin: (_handle, id) => `https://www.linkedin.com/feed/update/urn:li:share:${id}`,
    facebook: (handle, id) => `https://www.facebook.com/${handle.replace(/^@/, "")}/posts/${id}`,
    instagram: (_handle, id) => `https://www.instagram.com/p/${id}/`,
};

export class SimulatedPublisherAdapter implements PublisherAdapter {
    readonly name = "simulator";

    async publish(_post: PublishablePost, account: ConnectedAccount): Promise<PublishResult> {
        const externalId = `sim_${crypto.randomBytes(6).toString("hex")}`;
        const urlBuilder = PLATFORM_URLS[account.platform] ?? (() => `https://postrelay.local/posts/${externalId}`);
        return {
            platform: account.platform,
            handle: account.handle,
            externalId,
            url: urlBuilder(account.handle, externalId),
            publishedAt: new Date().toISOString(),
            provider: this.name,
        };
    }
}

const ZERNIO_BASE = (process.env.ZERNIO_API_BASE_URL || "https://zernio.com/api/v1").replace(/\/$/, "");
const zernioMediaCache = new Map<string, { publicUrl: string; expiresAt: number }>();

function mimeTypeFromFilename(filename: string): string {
    const ext = path.extname(filename).toLowerCase();
    switch (ext) {
        case ".jpg":
        case ".jpeg":
            return "image/jpeg";
        case ".png":
            return "image/png";
        case ".webp":
            return "image/webp";
        case ".gif":
            return "image/gif";
        case ".mp4":
            return "video/mp4";
        case ".mov":
            return "video/quicktime";
        default:
            return "image/jpeg";
    }
}

export class ZernioPublisherAdapter implements PublisherAdapter {
    readonly name = "zernio";
    private readonly apiKey: string;

    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }

    private async resolvePublicMediaUrl(rawUrl: string): Promise<string | null> {
        if (/^https?:\/\//i.test(rawUrl)) {
            return rawUrl;
        }

        if (!rawUrl.startsWith("/uploads/")) {
            return null;
        }

        const cached = zernioMediaCache.get(rawUrl);
        if (cached && cached.expiresAt > Date.now()) {
            return cached.publicUrl;
        }

        const filename = path.basename(rawUrl);
        const fullPath = path.join(env.uploadsDir, filename);
        let buffer: Buffer;
        try {
            buffer = await fs.readFile(fullPath);
        } catch {
            throw new Error(`Uploaded media file "${filename}" could not be found on disk. Please re-attach it.`);
        }

        const contentType = mimeTypeFromFilename(filename);
        const presignRes = await fetch(`${ZERNIO_BASE}/media/presign`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify({ filename, contentType }),
        });

        if (!presignRes.ok) {
            const errText = await presignRes.text();
            throw new Error(`Could not prepare media upload (${presignRes.status}): ${errText}`);
        }

        const presigned = (await presignRes.json()) as {
            uploadUrl?: string;
            publicUrl?: string;
            expiresIn?: number;
        };
        if (!presigned.uploadUrl || !presigned.publicUrl) {
            throw new Error("Media presign response did not return upload and public URLs.");
        }

        const putRes = await fetch(presigned.uploadUrl, {
            method: "PUT",
            headers: {
                "Content-Type": contentType,
            },
            body: new Uint8Array(buffer),
        });

        if (!putRes.ok) {
            const errText = await putRes.text();
            throw new Error(`Media upload to publishing storage failed (${putRes.status}): ${errText}`);
        }

        const ttlMs = Math.min((presigned.expiresIn ?? 3600) * 1000, 30 * 60 * 1000);
        zernioMediaCache.set(rawUrl, {
            publicUrl: presigned.publicUrl,
            expiresAt: Date.now() + ttlMs,
        });
        return presigned.publicUrl;
    }

    async publish(post: PublishablePost, account: ConnectedAccount): Promise<PublishResult> {
        if (!this.apiKey) {
            throw new Error("ZERNIO_API_KEY is not configured.");
        }

        const payload: Record<string, unknown> = {
            content: post.content,
            platforms: [
                {
                    platform: account.platform,
                    accountId: account.external_account_id ?? account.id,
                },
            ],
            publishNow: true,
        };

        const rawMedia =
            post.mediaUrls && post.mediaUrls.length > 0
                ? post.mediaUrls
                : post.mediaUrl
                  ? [post.mediaUrl]
                  : [];

        const resolvedUrls = (await Promise.all(rawMedia.map((u) => this.resolvePublicMediaUrl(u)))).filter(
            (u): u is string => Boolean(u)
        );

        if (account.platform === "instagram" && resolvedUrls.length === 0) {
            throw new Error("Instagram posts require at least one attached image or video.");
        }

        if (resolvedUrls.length > 0) {
            payload.mediaItems = resolvedUrls.map((url) => ({
                type: post.mediaType === "video" || /\.(mp4|mov)(\?|$)/i.test(url) ? "video" : "image",
                url,
            }));
        }

        const response = await fetch(`${ZERNIO_BASE}/posts`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${this.apiKey}`,
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error(`Zernio publish failed (${response.status}): ${text}`);
        }

        const data = (await response.json()) as {
            post?: {
                _id?: string;
                id?: string;
                url?: string;
                platforms?: Array<{ platform?: string; platformPostUrl?: string }>;
            };
            _id?: string;
            id?: string;
            url?: string;
        };
        const externalId = data.post?._id || data.post?.id || data._id || data.id || `zernio_${Date.now()}`;
        const platformPostUrl = data.post?.platforms?.find((p) => p.platform === account.platform)?.platformPostUrl
            || data.post?.platforms?.[0]?.platformPostUrl;
        return {
            platform: account.platform,
            handle: account.handle,
            externalId,
            url: platformPostUrl || data.post?.url || data.url || PLATFORM_URLS[account.platform](account.handle, externalId),
            publishedAt: new Date().toISOString(),
            provider: this.name,
        };
    }
}

export interface ZernioRemoteAccount {
    externalId: string;
    platform: PlatformId;
    handle: string;
    displayName: string;
    status: "connected" | "paused";
}

export async function getZernioOAuthConnectUrl(params: {
    platform: PlatformId;
    redirectUrl: string;
}): Promise<{ authUrl: string; profileId: string }> {
    const apiKey = process.env.ZERNIO_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("ZERNIO_API_KEY is not set in server/.env yet. Add your Zernio API key to launch live OAuth.");
    }

    const headers = {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
    };

    // 1. Find existing Zernio profile or create a default PostRelay profile
    let profileId = process.env.ZERNIO_PROFILE_ID?.trim() || "";
    if (!profileId) {
        const profilesRes = await fetch(`${ZERNIO_BASE}/profiles`, { headers });
        if (profilesRes.ok) {
            const profilesJson = (await profilesRes.json()) as {
                profiles?: Array<{ _id?: string; id?: string; isDefault?: boolean }>;
            };
            const list = profilesJson.profiles || [];
            const chosen = list.find((p) => p.isDefault) || list[0];
            profileId = chosen?._id || chosen?.id || "";
        }

        if (!profileId) {
            const createRes = await fetch(`${ZERNIO_BASE}/profiles`, {
                method: "POST",
                headers,
                body: JSON.stringify({ name: "PostRelay Workspace" }),
            });
            if (!createRes.ok) {
                throw new Error(`Could not create Zernio profile (${createRes.status}): ${await createRes.text()}`);
            }
            const created = (await createRes.json()) as { profile?: { _id?: string; id?: string } };
            profileId = created.profile?._id || created.profile?.id || "";
        }
    }

    if (!profileId) {
        throw new Error("Could not resolve a Zernio profileId.");
    }

    // 2. Request Zernio OAuth connect URL for the requested platform
    const qs = new URLSearchParams({
        profileId,
        redirect_url: params.redirectUrl,
    });
    const connectRes = await fetch(`${ZERNIO_BASE}/connect/${params.platform}?${qs.toString()}`, { headers });
    if (!connectRes.ok) {
        throw new Error(`Zernio OAuth init failed (${connectRes.status}): ${await connectRes.text()}`);
    }

    const connectJson = (await connectRes.json()) as { authUrl?: string; url?: string };
    const authUrl = connectJson.authUrl || connectJson.url;
    if (!authUrl) {
        throw new Error("Zernio did not return an OAuth authUrl.");
    }
    return { authUrl, profileId };
}

export async function listZernioConnectedAccounts(): Promise<ZernioRemoteAccount[]> {
    const apiKey = process.env.ZERNIO_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("ZERNIO_API_KEY is not set in server/.env yet.");
    }

    const res = await fetch(`${ZERNIO_BASE}/accounts`, {
        headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
        throw new Error(`Could not fetch Zernio accounts (${res.status}): ${await res.text()}`);
    }

    const json = (await res.json()) as {
        accounts?: Array<{
            _id?: string;
            id?: string;
            platform?: string;
            username?: string;
            handle?: string;
            name?: string;
            displayName?: string;
            enabled?: boolean;
            isActive?: boolean;
        }>;
    };

    const supported = new Set<PlatformId>(["twitter", "linkedin", "facebook", "instagram"]);
    const mapped: ZernioRemoteAccount[] = [];
    for (const raw of json.accounts || []) {
        const normalizedPlatform = (raw.platform === "x" ? "twitter" : raw.platform || "").toLowerCase() as PlatformId;
        if (!supported.has(normalizedPlatform)) continue;
        const externalId = raw._id || raw.id;
        if (!externalId) continue;
        const rawHandle = raw.username || raw.handle || raw.name || externalId;
        const handle =
            (normalizedPlatform === "twitter" || normalizedPlatform === "instagram") && !rawHandle.startsWith("@")
                ? `@${rawHandle}`
                : rawHandle;
        mapped.push({
            externalId,
            platform: normalizedPlatform,
            handle,
            displayName: raw.name || raw.displayName || rawHandle.replace(/^@/, ""),
            status: raw.enabled === false || raw.isActive === false ? "paused" : "connected",
        });
    }
    return mapped;
}

export class DirectOAuthPublisherAdapter implements PublisherAdapter {
    readonly name = "direct-oauth";

    async publish(post: PublishablePost, account: ConnectedAccount): Promise<PublishResult> {
        const token = account.access_token?.trim();
        if (!token) {
            throw new Error(`Missing OAuth access token for ${account.platform} (${account.handle})`);
        }

        if (account.platform === "twitter") {
            const resp = await fetch("https://api.twitter.com/2/tweets", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ text: post.content.slice(0, 280) }),
            });
            if (!resp.ok) {
                throw new Error(`X API publish failed (${resp.status}): ${await resp.text()}`);
            }
            const json = (await resp.json()) as { data?: { id?: string } };
            const externalId = json.data?.id || `x_${Date.now()}`;
            return {
                platform: "twitter",
                handle: account.handle,
                externalId,
                url: PLATFORM_URLS.twitter(account.handle, externalId),
                publishedAt: new Date().toISOString(),
                provider: this.name,
            };
        }

        if (account.platform === "linkedin") {
            const authorUrn = account.external_account_id || `urn:li:person:${account.id}`;
            const resp = await fetch("https://api.linkedin.com/v2/ugcPosts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    "X-Restli-Protocol-Version": "2.0.0",
                },
                body: JSON.stringify({
                    author: authorUrn,
                    lifecycleState: "PUBLISHED",
                    specificContent: {
                        "com.linkedin.ugc.ShareContent": {
                            shareCommentary: { text: post.content },
                            shareMediaCategory: "NONE",
                        },
                    },
                    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
                }),
            });
            if (!resp.ok) {
                throw new Error(`LinkedIn API publish failed (${resp.status}): ${await resp.text()}`);
            }
            const externalId = resp.headers.get("x-restli-id") || `li_${Date.now()}`;
            return {
                platform: "linkedin",
                handle: account.handle,
                externalId,
                url: PLATFORM_URLS.linkedin(account.handle, externalId),
                publishedAt: new Date().toISOString(),
                provider: this.name,
            };
        }

        if (account.platform === "facebook" || account.platform === "instagram") {
            const pageId = account.external_account_id;
            if (!pageId) {
                throw new Error(`Missing Meta page or IG account ID for ${account.handle}`);
            }
            const endpoint =
                account.platform === "facebook"
                    ? `https://graph.facebook.com/v21.0/${pageId}/feed`
                    : `https://graph.facebook.com/v21.0/${pageId}/media`;
            const body =
                account.platform === "facebook"
                    ? { message: post.content, access_token: token }
                    : { caption: post.content, image_url: post.mediaUrl ?? undefined, access_token: token };
            const resp = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            if (!resp.ok) {
                throw new Error(`Meta Graph publish failed (${resp.status}): ${await resp.text()}`);
            }
            const json = (await resp.json()) as { id?: string };
            const externalId = json.id || `meta_${Date.now()}`;
            return {
                platform: account.platform,
                handle: account.handle,
                externalId,
                url: PLATFORM_URLS[account.platform](account.handle, externalId),
                publishedAt: new Date().toISOString(),
                provider: this.name,
            };
        }

        throw new Error(`Unsupported direct OAuth platform: ${account.platform}`);
    }
}

export function getPublisherAdapter(): PublisherAdapter {
    const zernioKey = process.env.ZERNIO_API_KEY?.trim();
    if (zernioKey) {
        return new ZernioPublisherAdapter(zernioKey);
    }
    if (process.env.PUBLISHER_MODE?.trim().toLowerCase() === "direct") {
        return new DirectOAuthPublisherAdapter();
    }
    return new SimulatedPublisherAdapter();
}

export function getPublisherCapabilities() {
    const adapter = getPublisherAdapter();
    return {
        activeMode: adapter.name,
        zernioConfigured: Boolean(process.env.ZERNIO_API_KEY?.trim()),
        directOAuthEnabled: process.env.PUBLISHER_MODE?.trim().toLowerCase() === "direct",
        supportedPlatforms: ["twitter", "linkedin", "facebook", "instagram"] as PlatformId[],
    };
}
