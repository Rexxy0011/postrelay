import express, { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
    createCheckoutInvoice,
    getCryptomusMode,
    getStripeMode,
    handleStripeWebhookRaw,
    markInvoicePaid,
    PLAN_CATALOG,
    serializeInvoice,
    verifyCryptomusWebhookSignature,
    type BillingInvoiceRow,
} from "../services/payments.js";

const router = Router();

const checkoutSchema = z.object({
    plan: z.enum(["pro", "agency"]),
    billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
    provider: z.enum(["stripe", "cryptomus"]),
    cryptoCurrency: z.enum(["USDT", "BTC", "ETH", "SOL"]).optional(),
});

// Exported separately so index.ts can mount it BEFORE express.json() with raw body
export function handleStripeWebhookEndpoint(req: express.Request, res: express.Response) {
    try {
        const rawBody = req.body as Buffer;
        const signature = req.headers["stripe-signature"];
        const sig = Array.isArray(signature) ? signature[0] : signature;
        const result = handleStripeWebhookRaw(rawBody, sig);
        res.json(result);
    } catch (err) {
        console.warn("[Stripe Webhook] Verification failed:", err instanceof Error ? err.message : err);
        res.status(400).json({ error: err instanceof Error ? err.message : "Invalid Stripe webhook" });
    }
}

// Public Cryptomus webhook callback (verified via MD5 body signature)
router.post("/webhooks/cryptomus", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (!verifyCryptomusWebhookSignature(body)) {
        res.status(401).json({ error: "Invalid Cryptomus webhook signature" });
        return;
    }

    const status = typeof body.status === "string" ? body.status : "";
    const orderId = typeof body.order_id === "string" ? body.order_id : "";
    const uuid = typeof body.uuid === "string" ? body.uuid : undefined;

    if (orderId && (status === "paid" || status === "paid_over")) {
        try {
            markInvoicePaid(orderId, uuid);
        } catch (err) {
            console.warn("[Cryptomus Webhook] Invoice update failed:", err instanceof Error ? err.message : err);
        }
    }

    res.json({ received: true });
});

// Authenticated billing routes
router.use(requireAuth);

router.get("/status", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const rows = db
        .prepare("SELECT * FROM billing_invoices WHERE user_id = ? ORDER BY created_at DESC LIMIT 20")
        .all(userId) as BillingInvoiceRow[];

    res.json({
        stripeMode: getStripeMode(),
        cryptomusMode: getCryptomusMode(),
        currentPlan: req.user!.plan,
        plans: Object.values(PLAN_CATALOG),
        invoices: rows.map(serializeInvoice),
    });
});

router.post("/checkout", async (req: AuthedRequest, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid checkout payload" });
        return;
    }

    try {
        const originHeader = req.headers.origin;
        const originUrl =
            typeof originHeader === "string" && originHeader.startsWith("http")
                ? originHeader
                : process.env.PUBLIC_APP_URL || "http://localhost:5177";

        const result = await createCheckoutInvoice({
            userId: req.user!.id,
            userEmail: req.user!.email,
            plan: parsed.data.plan,
            billingCycle: parsed.data.billingCycle,
            provider: parsed.data.provider,
            cryptoCurrency: parsed.data.cryptoCurrency,
            originUrl,
        });

        res.status(201).json(result);
    } catch (err) {
        res.status(400).json({
            error: err instanceof Error ? err.message : "Could not start checkout session",
        });
    }
});

router.post("/invoices/:id/complete-test", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const row = db
        .prepare("SELECT * FROM billing_invoices WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as BillingInvoiceRow | undefined;

    if (!row) {
        res.status(404).json({ error: "Invoice not found" });
        return;
    }

    const isSimulated =
        !row.external_id || row.external_id.startsWith("cs_test_sim_") || row.external_id.startsWith("crm_sim_");
    if (!isSimulated) {
        res.status(400).json({ error: "Live provider invoices must be confirmed by webhook" });
        return;
    }

    const outcome = markInvoicePaid(row.id);
    res.json(outcome);
});

router.post("/invoices/:id/fail-test", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const row = db
        .prepare("SELECT * FROM billing_invoices WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as BillingInvoiceRow | undefined;

    if (!row) {
        res.status(404).json({ error: "Invoice not found" });
        return;
    }

    const isSimulated =
        !row.external_id || row.external_id.startsWith("cs_test_sim_") || row.external_id.startsWith("crm_sim_");
    if (!isSimulated) {
        res.status(400).json({ error: "Live provider invoices cannot be manually failed" });
        return;
    }

    db.prepare("UPDATE billing_invoices SET status = 'failed' WHERE id = ?").run(row.id);
    const updated = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(row.id) as BillingInvoiceRow;
    res.json({ invoice: serializeInvoice(updated) });
});

router.post("/invoices/:id/cancel", (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const row = db
        .prepare("SELECT * FROM billing_invoices WHERE id = ? AND user_id = ?")
        .get(req.params.id, userId) as BillingInvoiceRow | undefined;

    if (!row) {
        res.status(404).json({ error: "Invoice not found" });
        return;
    }
    if (row.status !== "pending") {
        res.status(400).json({ error: "Only pending invoices can be cancelled" });
        return;
    }

    db.prepare("UPDATE billing_invoices SET status = 'cancelled' WHERE id = ?").run(row.id);
    const updated = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(row.id) as BillingInvoiceRow;
    res.json({ invoice: serializeInvoice(updated) });
});

export default router;
