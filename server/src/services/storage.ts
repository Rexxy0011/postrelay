import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { put as putVercelBlob } from "@vercel/blob";
import { env } from "../config/env.js";

export type StorageMode = "vercel-blob" | "cloudflare-r2" | "local-disk";

interface R2Config {
    endpoint: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    publicUrl: string;
}

function hasVercelBlobToken(): boolean {
    return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function getR2Config(): R2Config | null {
    const endpoint = process.env.R2_ENDPOINT?.trim();
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const bucket = process.env.R2_BUCKET?.trim();
    const publicUrl = process.env.R2_PUBLIC_URL?.trim();

    if (endpoint && accessKeyId && secretAccessKey && bucket && publicUrl) {
        return { endpoint, accessKeyId, secretAccessKey, bucket, publicUrl };
    }
    return null;
}

let cachedClient: S3Client | null = null;

function getS3Client(cfg: R2Config): S3Client {
    if (!cachedClient) {
        cachedClient = new S3Client({
            region: "auto",
            endpoint: cfg.endpoint,
            credentials: {
                accessKeyId: cfg.accessKeyId,
                secretAccessKey: cfg.secretAccessKey,
            },
        });
    }
    return cachedClient;
}

export function getStorageMode(): StorageMode {
    if (hasVercelBlobToken()) return "vercel-blob";
    if (getR2Config()) return "cloudflare-r2";
    return "local-disk";
}

export async function storeMediaBuffer(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
}): Promise<{ mediaUrl: string; filename: string; storageMode: StorageMode }> {
    const ext = path.extname(params.originalName).toLowerCase() || ".png";
    const filename = `upload-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;

    if (hasVercelBlobToken()) {
        const blob = await putVercelBlob(`media/${filename}`, params.buffer, {
            access: "public",
            contentType: params.mimeType,
            addRandomSuffix: false,
        });
        return {
            mediaUrl: blob.url,
            filename,
            storageMode: "vercel-blob",
        };
    }

    const r2 = getR2Config();
    if (r2) {
        const key = `media/${filename}`;
        const client = getS3Client(r2);
        await client.send(
            new PutObjectCommand({
                Bucket: r2.bucket,
                Key: key,
                Body: params.buffer,
                ContentType: params.mimeType,
                CacheControl: "public, max-age=31536000, immutable",
            })
        );
        const baseUrl = r2.publicUrl.replace(/\/$/, "");
        return {
            mediaUrl: `${baseUrl}/${key}`,
            filename,
            storageMode: "cloudflare-r2",
        };
    }

    await fs.mkdir(env.uploadsDir, { recursive: true });
    await fs.writeFile(path.join(env.uploadsDir, filename), params.buffer);
    return {
        mediaUrl: `/uploads/${filename}`,
        filename,
        storageMode: "local-disk",
    };
}
