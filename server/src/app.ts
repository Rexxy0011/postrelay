import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { initDatabase } from "./db/database.js";
import { ensureDemoWorkspace } from "./db/seed.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { handleStripeWebhookEndpoint } from "./routes/billing.js";
import apiRouter from "./routes/index.js";

let initialized = false;

function ensureInitialized(): void {
    if (initialized) return;
    initDatabase();
    ensureDemoWorkspace();
    initialized = true;
}

export function createApp(): express.Express {
    ensureInitialized();

    const app = express();
    app.use(cors());

    // Stripe webhook MUST receive the raw request body for cryptographic signature verification
    app.post(
        "/api/billing/webhooks/stripe",
        express.raw({ type: "application/json" }),
        handleStripeWebhookEndpoint
    );

    app.use(express.json({ limit: "2mb" }));

    // Explicit upload route (works both locally and on Vercel Functions where express.static is ignored)
    app.get("/uploads/:filename", (req, res) => {
        const safeName = path.basename(req.params.filename);
        const fullPath = path.join(env.uploadsDir, safeName);
        if (!fs.existsSync(fullPath)) {
            res.status(404).json({ error: "File not found" });
            return;
        }
        res.sendFile(fullPath);
    });

    app.use("/api", apiRouter);
    app.use(errorHandler);

    return app;
}

export const app = createApp();
export default app;
