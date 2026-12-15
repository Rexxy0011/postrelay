import { Router } from "express";
import { env } from "../config/env.js";
import { getAiMode, getAiModel } from "../services/ai.js";
import { getCryptomusMode, getStripeMode } from "../services/payments.js";
import { getPublisherAdapter } from "../services/publisher/adapter.js";
import { getQueueMode } from "../services/queue.js";
import { processDueScheduledPosts } from "../services/scheduler.js";
import { getStorageMode } from "../services/storage.js";
import accountsRouter from "./accounts.js";
import activityRouter from "./activity.js";
import aiRouter from "./ai.js";
import analyticsRouter from "./analytics.js";
import authRouter from "./auth.js";
import billingRouter from "./billing.js";
import ideasRouter from "./ideas.js";
import newsletterRouter from "./newsletter.js";
import postsRouter from "./posts.js";
import rulesRouter from "./rules.js";
import uploadsRouter from "./uploads.js";

const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        service: "postrelay-api",
        runtime: env.isVercel ? "vercel" : "node",
        aiMode: getAiMode(),
        aiModel: getAiModel(),
        publisherMode: getPublisherAdapter().name,
        queueMode: getQueueMode(),
        storageMode: getStorageMode(),
        stripeMode: getStripeMode(),
        cryptomusMode: getCryptomusMode(),
        timestamp: new Date().toISOString(),
    });
});

// Scheduled publish trigger for Vercel Schedules / external cron runners
apiRouter.all("/cron/publish", async (req, res, next) => {
    try {
        if (env.cronSecret) {
            const authHeader = req.headers.authorization;
            if (authHeader !== `Bearer ${env.cronSecret}`) {
                res.status(401).json({ error: "Unauthorized cron invocation" });
                return;
            }
        }
        const processed = await processDueScheduledPosts();
        res.json({ ok: true, processed, timestamp: new Date().toISOString() });
    } catch (err) {
        next(err);
    }
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/accounts", accountsRouter);
apiRouter.use("/posts", postsRouter);
apiRouter.use("/ideas", ideasRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/rules", rulesRouter);
apiRouter.use("/uploads", uploadsRouter);
apiRouter.use("/billing", billingRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/newsletter", newsletterRouter);
apiRouter.use("/", activityRouter);

export default apiRouter;
