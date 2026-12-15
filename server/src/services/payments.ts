import crypto from "node:crypto";
import Stripe from "stripe";
import { db, logActivity, newId, nowIso } from "../db/database.js";
import { getUserById } from "../middleware/auth.js";

export type PaidPlanId = "pro" | "agency";
export type BillingCycle = "monthly" | "yearly";
export type PaymentProvider = "stripe" | "cryptomus";
export type CryptoCurrency = "USDT" | "BTC" | "ETH" | "SOL";

export interface PlanCatalogEntry {
    id: PaidPlanId;
    name: string;
    monthlyUsd: number;
    yearlyUsd: number;
    aiCreditsLimit: number;
    summary: string;
}

export const PLAN_CATALOG: Record<PaidPlanId, PlanCatalogEntry> = {
    pro: {
        id: "pro",
        name: "PostRelay Pro",
        monthlyUsd: 12,
        yearlyUsd: 108, // $9/mo billed yearly
        aiCreditsLimit: 200,
        summary: "Unlimited channels, 200 AI credits/mo, 1-to-Many Remix, Gap Autopilot, and Evergreen Relay",
    },
    agency: {
        id: "agency",
        name: "PostRelay Studio",
        monthlyUsd: 39,
        yearlyUsd: 348, // $29/mo billed yearly
        aiCreditsLimit: 2000,
        summary: "Multi-brand workspaces, 2,000 AI credits/mo, priority BullMQ worker lane, and client seats",
    },
};

export interface BillingInvoiceRow {
    id: string;
    user_id: string;
    provider: PaymentProvider;
    plan: PaidPlanId;
    billing_cycle: BillingCycle;
    amount_usd: number;
    currency: string;
    crypto_currency: string | null;
    status: "pending" | "paid" | "failed" | "cancelled";
    external_id: string | null;
    checkout_url: string | null;
    created_at: string;
    paid_at: string | null;
}

export function serializeInvoice(row: BillingInvoiceRow) {
    return {
        id: row.id,
        provider: row.provider,
        plan: row.plan,
        billingCycle: row.billing_cycle,
        amountUsd: row.amount_usd,
        currency: row.currency,
        cryptoCurrency: row.crypto_currency,
        status: row.status,
        externalId: row.external_id,
        checkoutUrl: row.checkout_url,
        createdAt: row.created_at,
        paidAt: row.paid_at,
    };
}

let cachedStripe: Stripe | null = null;

function getStripeClient(): Stripe | null {
    const secret = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secret) return null;
    if (!cachedStripe) {
        cachedStripe = new Stripe(secret);
    }
    return cachedStripe;
}

export function getStripeMode(): "live" | "test" | "simulator" {
    const secret = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secret) return "simulator";
    return secret.startsWith("sk_live_") ? "live" : "test";
}

export function getCryptomusMode(): "live" | "simulator" {
    const merchant = process.env.CRYPTOMUS_MERCHANT_ID?.trim();
    const apiKey = process.env.CRYPTOMUS_API_KEY?.trim();
    return merchant && apiKey ? "live" : "simulator";
}

export function computeCryptomusSign(payloadObj: Record<string, unknown>, apiKey: string): string {
    // Cryptomus requires MD5(base64(json_with_escaped_slashes) + apiKey)
    const json = JSON.stringify(payloadObj).replace(/\//g, "\\/");
    const b64 = Buffer.from(json, "utf8").toString("base64");
    return crypto.createHash("md5").update(b64 + apiKey).digest("hex");
}

export function verifyCryptomusWebhookSignature(body: Record<string, unknown>): boolean {
    const apiKey = process.env.CRYPTOMUS_API_KEY?.trim();
    if (!apiKey) return false;
    const incomingSign = typeof body.sign === "string" ? body.sign : "";
    if (!incomingSign) return false;

    const rest: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) {
        if (k !== "sign") rest[k] = v;
    }

    const expected = computeCryptomusSign(rest, apiKey);
    const a = Buffer.from(incomingSign, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

const DEMO_CRYPTO_RATES: Record<CryptoCurrency, { rateUsd: number; network: string; prefix: string }> = {
    USDT: { rateUsd: 1, network: "TRC-20 (TRON)", prefix: "TPr8k9Demo" },
    BTC: { rateUsd: 92000, network: "Bitcoin Mainnet", prefix: "bc1qdemo" },
    ETH: { rateUsd: 3200, network: "Ethereum ERC-20", prefix: "0xDemo92F" },
    SOL: { rateUsd: 185, network: "Solana Mainnet", prefix: "PRSoLDemo" },
};

function buildSimulatedCryptoDetails(invoiceId: string, amountUsd: number, coin: CryptoCurrency) {
    const spec = DEMO_CRYPTO_RATES[coin] || DEMO_CRYPTO_RATES.USDT;
    const hash = crypto.createHash("sha256").update(invoiceId).digest("hex");
    const address = `${spec.prefix}${hash.slice(0, 24)}`;
    const cryptoAmount =
        coin === "USDT" ? amountUsd.toFixed(2) : (amountUsd / spec.rateUsd).toFixed(coin === "BTC" ? 6 : 5);
    return {
        coin,
        network: spec.network,
        address,
        cryptoAmount,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };
}

export function markInvoicePaid(invoiceId: string, externalId?: string | null) {
    const invoice = db
        .prepare("SELECT * FROM billing_invoices WHERE id = ?")
        .get(invoiceId) as BillingInvoiceRow | undefined;

    if (!invoice) {
        throw new Error("Invoice not found");
    }

    if (invoice.status === "paid") {
        return {
            invoice: serializeInvoice(invoice),
            user: getUserById(invoice.user_id),
        };
    }

    const paidAt = nowIso();
    const planConfig = PLAN_CATALOG[invoice.plan];

    db.prepare(`
        UPDATE billing_invoices
        SET status = 'paid', paid_at = ?, external_id = COALESCE(?, external_id)
        WHERE id = ?
    `).run(paidAt, externalId ?? null, invoice.id);

    db.prepare(`
        UPDATE users
        SET plan = ?, ai_credits_limit = ?
        WHERE id = ?
    `).run(invoice.plan, planConfig.aiCreditsLimit, invoice.user_id);

    const providerLabel = invoice.provider === "stripe" ? "Stripe" : `Cryptomus (${invoice.crypto_currency || "USDT"})`;
    logActivity({
        userId: invoice.user_id,
        actionType: "PAYMENT_SUCCEEDED",
        description: `Upgraded to ${planConfig.name} ($${invoice.amount_usd} ${invoice.billing_cycle}) via ${providerLabel}`,
        metadata: {
            invoiceId: invoice.id,
            provider: invoice.provider,
            plan: invoice.plan,
            billingCycle: invoice.billing_cycle,
            amountUsd: invoice.amount_usd,
        },
    });

    const updatedInvoice = db
        .prepare("SELECT * FROM billing_invoices WHERE id = ?")
        .get(invoice.id) as BillingInvoiceRow;

    return {
        invoice: serializeInvoice(updatedInvoice),
        user: getUserById(invoice.user_id),
    };
}

export async function createCheckoutInvoice(params: {
    userId: string;
    userEmail: string;
    plan: PaidPlanId;
    billingCycle: BillingCycle;
    provider: PaymentProvider;
    cryptoCurrency?: CryptoCurrency;
    originUrl: string;
}) {
    const planConfig = PLAN_CATALOG[params.plan];
    const amountUsd = params.billingCycle === "yearly" ? planConfig.yearlyUsd : planConfig.monthlyUsd;
    const invoiceId = newId();
    const now = nowIso();
    const coin: CryptoCurrency | null = params.provider === "cryptomus" ? params.cryptoCurrency || "USDT" : null;

    if (params.provider === "stripe") {
        const stripe = getStripeClient();
        if (stripe) {
            const session = await stripe.checkout.sessions.create({
                mode: "subscription",
                customer_email: params.userEmail,
                line_items: [
                    {
                        quantity: 1,
                        price_data: {
                            currency: "usd",
                            unit_amount: Math.round(amountUsd * 100),
                            recurring: {
                                interval: params.billingCycle === "yearly" ? "year" : "month",
                            },
                            product_data: {
                                name: planConfig.name,
                                description: planConfig.summary,
                            },
                        },
                    },
                ],
                metadata: {
                    invoiceId,
                    userId: params.userId,
                    plan: params.plan,
                    billingCycle: params.billingCycle,
                },
                success_url: `${params.originUrl}/dashboard/settings?billing=success&provider=stripe&invoice=${invoiceId}`,
                cancel_url: `${params.originUrl}/dashboard/settings?billing=cancelled&provider=stripe&invoice=${invoiceId}`,
            });

            db.prepare(`
                INSERT INTO billing_invoices (id, user_id, provider, plan, billing_cycle, amount_usd, currency, crypto_currency, status, external_id, checkout_url, created_at)
                VALUES (?, ?, 'stripe', ?, ?, ?, 'USD', NULL, 'pending', ?, ?, ?)
            `).run(
                invoiceId,
                params.userId,
                params.plan,
                params.billingCycle,
                amountUsd,
                session.id,
                session.url ?? null,
                now
            );

            const row = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(invoiceId) as BillingInvoiceRow;
            return {
                mode: getStripeMode(),
                invoice: serializeInvoice(row),
                checkoutUrl: session.url,
                cryptoDetails: null,
            };
        }

        // Local demo test checkout when STRIPE_SECRET_KEY is not configured
        const externalId = `cs_test_sim_${crypto.randomBytes(6).toString("hex")}`;
        db.prepare(`
            INSERT INTO billing_invoices (id, user_id, provider, plan, billing_cycle, amount_usd, currency, crypto_currency, status, external_id, checkout_url, created_at)
            VALUES (?, ?, 'stripe', ?, ?, ?, 'USD', NULL, 'pending', ?, NULL, ?)
        `).run(invoiceId, params.userId, params.plan, params.billingCycle, amountUsd, externalId, now);

        const row = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(invoiceId) as BillingInvoiceRow;
        return {
            mode: "simulator" as const,
            invoice: serializeInvoice(row),
            checkoutUrl: null,
            cryptoDetails: null,
        };
    }

    // Cryptomus flow
    const merchantId = process.env.CRYPTOMUS_MERCHANT_ID?.trim();
    const apiKey = process.env.CRYPTOMUS_API_KEY?.trim();
    const selectedCoin = coin || "USDT";

    if (merchantId && apiKey) {
        const publicApiBase = (process.env.PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
        const payload: Record<string, unknown> = {
            amount: amountUsd.toFixed(2),
            currency: "USD",
            order_id: invoiceId,
            to_currency: selectedCoin,
            url_return: `${params.originUrl}/dashboard/settings?billing=success&provider=cryptomus&invoice=${invoiceId}`,
            url_callback: `${publicApiBase}/api/billing/webhooks/cryptomus`,
            is_payment_multiple: false,
            lifetime: 3600,
        };
        const sign = computeCryptomusSign(payload, apiKey);

        const resp = await fetch("https://api.cryptomus.com/v1/payment", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                merchant: merchantId,
                sign,
            },
            body: JSON.stringify(payload),
        });

        if (!resp.ok) {
            const text = await resp.text();
            throw new Error(`Cryptomus invoice creation failed (${resp.status}): ${text}`);
        }

        const data = (await resp.json()) as {
            result?: {
                uuid?: string;
                url?: string;
                address?: string;
                network?: string;
                payer_amount?: string;
                payer_currency?: string;
            };
        };

        const externalId = data.result?.uuid || `crm_${Date.now()}`;
        const checkoutUrl = data.result?.url || null;

        db.prepare(`
            INSERT INTO billing_invoices (id, user_id, provider, plan, billing_cycle, amount_usd, currency, crypto_currency, status, external_id, checkout_url, created_at)
            VALUES (?, ?, 'cryptomus', ?, ?, ?, 'USD', ?, 'pending', ?, ?, ?)
        `).run(
            invoiceId,
            params.userId,
            params.plan,
            params.billingCycle,
            amountUsd,
            selectedCoin,
            externalId,
            checkoutUrl,
            now
        );

        const row = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(invoiceId) as BillingInvoiceRow;
        return {
            mode: "live" as const,
            invoice: serializeInvoice(row),
            checkoutUrl,
            cryptoDetails: data.result?.address
                ? {
                      coin: (data.result.payer_currency as CryptoCurrency) || selectedCoin,
                      network: data.result.network || selectedCoin,
                      address: data.result.address,
                      cryptoAmount: data.result.payer_amount || amountUsd.toFixed(2),
                      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                  }
                : null,
        };
    }

    // Local demo Cryptomus checkout when CRYPTOMUS_MERCHANT_ID / CRYPTOMUS_API_KEY are unset
    const externalId = `crm_sim_${crypto.randomBytes(6).toString("hex")}`;
    db.prepare(`
        INSERT INTO billing_invoices (id, user_id, provider, plan, billing_cycle, amount_usd, currency, crypto_currency, status, external_id, checkout_url, created_at)
        VALUES (?, ?, 'cryptomus', ?, ?, ?, 'USD', ?, 'pending', ?, NULL, ?)
    `).run(invoiceId, params.userId, params.plan, params.billingCycle, amountUsd, selectedCoin, externalId, now);

    const row = db.prepare("SELECT * FROM billing_invoices WHERE id = ?").get(invoiceId) as BillingInvoiceRow;
    return {
        mode: "simulator" as const,
        invoice: serializeInvoice(row),
        checkoutUrl: null,
        cryptoDetails: buildSimulatedCryptoDetails(invoiceId, amountUsd, selectedCoin),
    };
}

export function handleStripeWebhookRaw(rawBody: Buffer, signatureHeader: string | undefined) {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!stripe || !webhookSecret) {
        throw new Error("Stripe webhook secret is not configured");
    }
    if (!signatureHeader) {
        throw new Error("Missing stripe-signature header");
    }

    const event = stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
    if (event.type === "checkout.session.completed") {
        const session = event.data.object as Stripe.Checkout.Session;
        const invoiceId = session.metadata?.invoiceId;
        if (invoiceId) {
            markInvoicePaid(invoiceId, session.id);
        }
    }
    return { received: true, eventType: event.type };
}
