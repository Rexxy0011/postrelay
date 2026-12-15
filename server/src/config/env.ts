import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "../..");

export const isVercel = Boolean(process.env.VERCEL);

const dataDir = isVercel
    ? path.join(os.tmpdir(), "postrelay-data")
    : path.resolve(serverRoot, "data");

const uploadsDir = isVercel
    ? path.join(os.tmpdir(), "postrelay-uploads")
    : path.resolve(serverRoot, "uploads");

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

export const env = {
    isVercel,
    nodeEnv: process.env.NODE_ENV || "development",
    port: Number(process.env.PORT) || 4000,
    publicAppUrl: (process.env.PUBLIC_APP_URL || "http://localhost:5177").replace(/\/$/, ""),
    cronSecret: process.env.CRON_SECRET?.trim() || "",
    dataDir,
    dbPath: path.join(dataDir, "postrelay.db"),
    uploadsDir,
} as const;
