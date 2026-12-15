import "dotenv/config";
import app from "./app.js";
import { env } from "./config/env.js";
import { getAiMode } from "./services/ai.js";
import { getCryptomusMode, getStripeMode } from "./services/payments.js";
import { getPublisherAdapter } from "./services/publisher/adapter.js";
import { closePublishingQueue, getQueueMode, startPublishingQueue } from "./services/queue.js";
import { getStorageMode } from "./services/storage.js";

// Local Node development / standalone server mode.
// On Vercel Functions (`process.env.VERCEL`), Vercel invokes the default-exported Express `app` directly.
if (!env.isVercel) {
    startPublishingQueue();

    const server = app.listen(env.port, () => {
        console.log(`[PostRelay API] Listening on http://localhost:${env.port}`);
        console.log(
            `[PostRelay API] AI: ${getAiMode()} | Publisher: ${getPublisherAdapter().name} | Queue: ${getQueueMode()} | Storage: ${getStorageMode()} | Stripe: ${getStripeMode()} | Cryptomus: ${getCryptomusMode()}`
        );
    });

    const shutdown = async () => {
        await closePublishingQueue();
        server.close(() => process.exit(0));
    };

    process.on("SIGINT", () => void shutdown());
    process.on("SIGTERM", () => void shutdown());
}

export default app;
