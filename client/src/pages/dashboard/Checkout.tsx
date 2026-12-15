import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircleIcon,
    ArrowLeftIcon,
    CheckCircle2Icon,
    CheckIcon,
    CoinsIcon,
    CopyIcon,
    CreditCardIcon,
    LockIcon,
    ShieldCheckIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getPlanLimits, type PlanTier } from "@/config/plans";
import { api, type BillingInvoice, type CryptoCheckoutDetails } from "@/services/api";
import { CustomSelect } from "@/components/ui/CustomSelect";

type PaidPlan = "pro" | "agency";
type BillingCycle = "monthly" | "yearly";
type Provider = "stripe" | "cryptomus";
type CryptoCoin = "USDT" | "BTC" | "ETH" | "SOL";

const PLAN_RANK: Record<PlanTier, number> = {
    starter: 0,
    pro: 1,
    agency: 2,
};

const PAID_PLANS: Record<
    PaidPlan,
    {
        id: PaidPlan;
        name: string;
        tagline: string;
        monthlyUsd: number;
        yearlyMonthlyUsd: number;
        creditsLabel: string;
        benefits: string[];
    }
> = {
    pro: {
        id: "pro",
        name: "Pro",
        tagline: "Unlimited channels and full AI automation at one flat rate.",
        monthlyUsd: 12,
        yearlyMonthlyUsd: 9,
        creditsLabel: "200 AI credits/mo",
        benefits: [
            "Unlimited social channels (zero per-channel fees)",
            "Unlimited scheduled posts and auto-publishing",
            "200 AI Studio & Remix credits per month",
            "Audience Focus Group Pre-Flight (4 reader personas)",
            "1-to-Many Platform Remix for native channel drafts",
            "Calendar Gap Autopilot + Brand Voice DNA",
            "Evergreen Relay auto-recycling and unlimited Auto-Engage rules",
        ],
    },
    agency: {
        id: "agency",
        name: "Studio",
        tagline: "Built for teams and agencies managing multiple brands.",
        monthlyUsd: 39,
        yearlyMonthlyUsd: 29,
        creditsLabel: "2,000 AI credits/mo",
        benefits: [
            "Everything in Pro, plus 5 workspace team seats",
            "2,000 AI Studio & Remix credits per month",
            "Dedicated Brand Voice DNA per client brand",
            "Unlimited Auto-Engage rules and Evergreen queues",
            "Priority publishing queue and human support",
        ],
    },
};

const CRYPTO_COINS: Array<{ value: CryptoCoin; label: string }> = [
    { value: "USDT", label: "USDT (TRC-20)" },
    { value: "BTC", label: "Bitcoin (BTC)" },
    { value: "ETH", label: "Ethereum (ETH)" },
    { value: "SOL", label: "Solana (SOL)" },
];

function parseInitialPlan(raw: string | null): PaidPlan {
    if (raw === "agency" || raw === "studio") return "agency";
    return "pro";
}

function parseInitialCoin(raw: string | null): CryptoCoin {
    if (raw === "BTC" || raw === "ETH" || raw === "SOL") return raw;
    return "USDT";
}

function formatCardInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatExpiryInput(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
}

export default function Checkout() {
    const { user, loading: authLoading, setUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [plan, setPlan] = useState<PaidPlan>(() => parseInitialPlan(searchParams.get("plan")));
    const [cycle, setCycle] = useState<BillingCycle>(() =>
        searchParams.get("cycle") === "yearly" ? "yearly" : "monthly"
    );
    const [provider, setProvider] = useState<Provider>(() =>
        searchParams.get("provider") === "cryptomus" ? "cryptomus" : "stripe"
    );
    const [cryptoCoin, setCryptoCoin] = useState<CryptoCoin>(() => parseInitialCoin(searchParams.get("coin")));

    const [cardName, setCardName] = useState(user?.name || "");
    const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
    const [cardExpiry, setCardExpiry] = useState("12/29");
    const [cardCvc, setCardCvc] = useState("424");

    const [cryptoInvoice, setCryptoInvoice] = useState<{
        key: string;
        invoice: BillingInvoice;
        details: CryptoCheckoutDetails | null;
    } | null>(null);
    const [copiedAddr, setCopiedAddr] = useState(false);

    const [submitting, setSubmitting] = useState(false);
    const [confirmedPlan, setConfirmedPlan] = useState<PaidPlan | null>(null);
    const [error, setError] = useState<string | null>(null);

    const activeCryptoReqRef = useRef<string | null>(null);

    const cryptoKey = `${plan}:${cycle}:${cryptoCoin}`;

    useEffect(() => {
        if (!user || provider !== "cryptomus") return;
        if (PLAN_RANK[user.plan] >= PLAN_RANK[plan]) return;
        if (cryptoInvoice?.key === cryptoKey || activeCryptoReqRef.current === cryptoKey) return;

        let cancelled = false;
        activeCryptoReqRef.current = cryptoKey;

        api.createCheckout({
            plan,
            billingCycle: cycle,
            provider: "cryptomus",
            cryptoCurrency: cryptoCoin,
        })
            .then((res) => {
                if (cancelled) return;
                if (res.checkoutUrl && res.mode !== "simulator") {
                    window.location.assign(res.checkoutUrl);
                    return;
                }
                setCryptoInvoice({
                    key: cryptoKey,
                    invoice: res.invoice,
                    details: res.cryptoDetails,
                });
            })
            .catch((err) => {
                if (cancelled) return;
                setError(err instanceof Error ? err.message : "Could not generate crypto payment address.");
            })
            .finally(() => {
                if (activeCryptoReqRef.current === cryptoKey) {
                    activeCryptoReqRef.current = null;
                }
            });

        return () => {
            cancelled = true;
        };
    }, [cryptoCoin, cryptoInvoice?.key, cryptoKey, cycle, plan, provider, user]);

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f3f7fa]">
                <div className="flex flex-col items-center gap-3">
                    <div className="size-8 border-2 border-[#0f6896] border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm text-[#5e7180]">Preparing secure checkout...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        const nextUrl = `${location.pathname}${location.search}`;
        return (
            <Navigate
                to={`/login?mode=signup&plan=${plan}&cycle=${cycle}&next=${encodeURIComponent(nextUrl)}`}
                replace
            />
        );
    }

    const planSpec = PAID_PLANS[plan];
    const monthlyRate = cycle === "yearly" ? planSpec.yearlyMonthlyUsd : planSpec.monthlyUsd;
    const totalDue = cycle === "yearly" ? planSpec.yearlyMonthlyUsd * 12 : planSpec.monthlyUsd;
    const yearlySavings = (planSpec.monthlyUsd - planSpec.yearlyMonthlyUsd) * 12;
    const alreadyCovered = PLAN_RANK[user.plan] >= PLAN_RANK[plan];

    const finishAndRedirect = (updatedPlan: PlanTier) => {
        window.dispatchEvent(new Event("postrelay:workspace-refresh"));
        toast.success(
            `Upgraded to PostRelay ${updatedPlan === "agency" ? "Studio" : "Pro"}. Your new features are active.`
        );
        setConfirmedPlan(updatedPlan === "agency" ? "agency" : "pro");
        setTimeout(() => {
            navigate("/dashboard", { replace: true });
        }, 650);
    };

    const handleStripePay = async (e: React.FormEvent) => {
        e.preventDefault();
        if (alreadyCovered || submitting) return;
        setError(null);

        const digits = cardNumber.replace(/\s+/g, "");
        if (digits.length < 15) {
            const msg = "Enter a valid 16-digit card number.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
            const msg = "Enter a valid expiry date in MM/YY format.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (!/^\d{3,4}$/.test(cardCvc.trim())) {
            const msg = "Enter a valid 3 or 4 digit CVC.";
            setError(msg);
            toast.error(msg);
            return;
        }

        setSubmitting(true);
        try {
            const checkoutRes = await api.createCheckout({
                plan,
                billingCycle: cycle,
                provider: "stripe",
            });

            if (checkoutRes.checkoutUrl && checkoutRes.mode !== "simulator") {
                window.location.assign(checkoutRes.checkoutUrl);
                return;
            }

            await new Promise((r) => setTimeout(r, 500));

            if (digits === "4000000000000002") {
                await api.failTestInvoice(checkoutRes.invoice.id).catch(() => {});
                const msg = "Your card was declined. Try 4242 4242 4242 4242 for a successful test charge.";
                setError(msg);
                toast.error("Card declined. Try test card 4242.");
                return;
            }
            if (digits === "4000000000009995") {
                await api.failTestInvoice(checkoutRes.invoice.id).catch(() => {});
                const msg = "Your card has insufficient funds. Try 4242 4242 4242 4242 instead.";
                setError(msg);
                toast.error("Insufficient funds on card.");
                return;
            }

            const { user: updated } = await api.completeTestInvoice(checkoutRes.invoice.id);
            setUser(updated);
            finishAndRedirect(updated.plan);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Payment could not be completed.";
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCryptoConfirm = async () => {
        if (alreadyCovered || submitting) return;
        setError(null);
        setSubmitting(true);
        try {
            let invoiceId = cryptoInvoice?.key === cryptoKey ? cryptoInvoice.invoice.id : null;
            if (!invoiceId) {
                const fresh = await api.createCheckout({
                    plan,
                    billingCycle: cycle,
                    provider: "cryptomus",
                    cryptoCurrency: cryptoCoin,
                });
                if (fresh.checkoutUrl && fresh.mode !== "simulator") {
                    window.location.assign(fresh.checkoutUrl);
                    return;
                }
                invoiceId = fresh.invoice.id;
            }

            await new Promise((r) => setTimeout(r, 450));
            const { user: updated } = await api.completeTestInvoice(invoiceId);
            setUser(updated);
            finishAndRedirect(updated.plan);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not confirm crypto payment.";
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const copyAddress = (addr: string) => {
        void navigator.clipboard?.writeText(addr);
        setCopiedAddr(true);
        toast.success("Deposit address copied.");
        setTimeout(() => setCopiedAddr(false), 1800);
    };

    const activeCryptoDetails = cryptoInvoice?.key === cryptoKey ? cryptoInvoice.details : null;
    const cryptoLoading = provider === "cryptomus" && !alreadyCovered && !activeCryptoDetails && !error;

    return (
        <div className="min-h-screen bg-[#f3f7fa] flex flex-col">
            {/* Clean Checkout Top Bar */}
            <header className="sticky top-0 z-20 h-16 sm:h-18 bg-[#fbfdfe]/95 backdrop-blur-md border-b border-[#dce6ee] px-5 sm:px-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                    <Link to="/dashboard" className="flex items-center shrink-0">
                        <img src="/logo-full.png?v=4" alt="PostRelay" className="h-12 sm:h-13 w-auto object-contain" />
                    </Link>
                    <span className="hidden sm:inline-block h-5 w-px bg-[#dce6ee]" />
                    <Link
                        to="/dashboard/settings#billing"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5e7180] hover:text-[#162633] transition-colors"
                    >
                        <ArrowLeftIcon className="size-3.5" />
                        <span>Back to Billing</span>
                    </Link>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5e7180]">
                    <LockIcon className="size-3.5 text-[#0f6896]" />
                    <span className="hidden sm:inline">Encrypted checkout</span>
                </div>
            </header>

            <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
                {confirmedPlan ? (
                    <div className="max-w-lg mx-auto rounded-3xl bg-[#162633] text-white p-8 sm:p-10 text-center space-y-4 shadow-[0_24px_60px_-24px_rgba(22,38,51,0.5)]">
                        <div className="size-12 rounded-2xl bg-[#8ce0ff]/15 text-[#8ce0ff] flex items-center justify-center mx-auto">
                            <CheckCircle2Icon className="size-6" />
                        </div>
                        <h1 className="buffer-heading text-2xl font-semibold !text-white">
                            PostRelay {confirmedPlan === "agency" ? "Studio" : "Pro"} activated
                        </h1>
                        <p className="text-sm text-[#a9c0d1]">
                            Payment confirmed. Redirecting to your dashboard with your new features unlocked...
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        {/* LEFT COLUMN (5 cols): Plan Selection + Order Summary + Unlocked Benefits */}
                        <div className="lg:col-span-5 space-y-5">
                            <div className="space-y-1.5">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f6896]">
                                    Workspace Upgrade
                                </span>
                                <h1 className="buffer-heading text-2xl sm:text-3xl font-semibold text-[#162633]">
                                    Complete your upgrade
                                </h1>
                                <p className="text-xs sm:text-sm text-[#5e7180]">
                                    Unlock all {planSpec.name} features immediately for{" "}
                                    <span className="font-medium text-[#162633]">{user.email}</span>.
                                </p>
                            </div>

                            {/* Unified Order Summary Card */}
                            <div className="rounded-3xl bg-[#fbfdfe] border border-[#dce6ee] shadow-xs overflow-hidden">
                                {/* Plan & Cycle Selectors */}
                                <div className="p-6 space-y-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-[#5e7180]">Plan</span>
                                        <div className="inline-flex rounded-full bg-[#f3f7fa] border border-[#dce6ee] p-0.5">
                                            {(["pro", "agency"] as const).map((tier) => (
                                                <button
                                                    key={tier}
                                                    type="button"
                                                    onClick={() => {
                                                        setPlan(tier);
                                                        setError(null);
                                                    }}
                                                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                                                        plan === tier
                                                            ? "bg-[#162633] text-white"
                                                            : "text-[#5e7180] hover:text-[#162633]"
                                                    }`}
                                                >
                                                    {PAID_PLANS[tier].name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-medium text-[#5e7180]">Billing cycle</span>
                                        <div className="inline-flex rounded-full bg-[#f3f7fa] border border-[#dce6ee] p-0.5">
                                            <button
                                                type="button"
                                                onClick={() => setCycle("monthly")}
                                                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                                                    cycle === "monthly"
                                                        ? "bg-white text-[#162633] shadow-2xs"
                                                        : "text-[#5e7180] hover:text-[#162633]"
                                                }`}
                                            >
                                                Monthly
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCycle("yearly")}
                                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                                                    cycle === "yearly"
                                                        ? "bg-white text-[#162633] shadow-2xs"
                                                        : "text-[#5e7180] hover:text-[#162633]"
                                                }`}
                                            >
                                                <span>Yearly</span>
                                                <span className="text-[10px] font-semibold text-[#0f6896]">-25%</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Itemized Price Breakdown */}
                                <div className="px-6 py-5 border-t border-[#e9f0f5] bg-[#f8fbfd] space-y-2.5">
                                    <div className="flex items-baseline justify-between gap-3">
                                        <div>
                                            <div className="text-sm font-semibold text-[#162633]">
                                                PostRelay {planSpec.name}
                                            </div>
                                            <div className="text-xs text-[#5e7180] mt-0.5">
                                                ${monthlyRate}/month · {cycle === "yearly" ? "billed annually" : "billed monthly"}
                                            </div>
                                        </div>
                                        <div className="text-2xl font-bold text-[#162633] tabular-nums">
                                            ${totalDue.toFixed(2)}
                                        </div>
                                    </div>

                                    {cycle === "yearly" && (
                                        <div className="flex items-center justify-between text-xs text-[#116b52]">
                                            <span>Annual savings (-25%)</span>
                                            <span className="font-semibold tabular-nums">-${yearlySavings.toFixed(2)}/yr</span>
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between text-xs pt-2.5 border-t border-[#e6eef4]">
                                        <span className="font-medium text-[#3d4e5c]">Total due today (USD)</span>
                                        <span className="font-bold text-[#162633] tabular-nums">
                                            ${totalDue.toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                {/* Quiet Included Benefits Section */}
                                <div className="p-6 border-t border-[#e9f0f5] space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5e7180]">
                                            What&apos;s included
                                        </span>
                                        <span className="text-[11px] text-[#7c92a2]">
                                            {getPlanLimits(user.plan).shortLabel} → {planSpec.name}
                                        </span>
                                    </div>
                                    <ul className="space-y-2 text-xs text-[#3d4e5c]">
                                        {planSpec.benefits.map((perk) => (
                                            <li key={perk} className="flex items-start gap-2.5 leading-snug">
                                                <CheckIcon className="size-3.5 text-[#0f6896] shrink-0 mt-0.5 stroke-[2.5]" />
                                                <span>{perk}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT COLUMN (7 cols): Payment Details Form */}
                        <div className="lg:col-span-7">
                            <div className="rounded-3xl bg-[#fbfdfe] border border-[#dce6ee] shadow-raised p-6 sm:p-8 space-y-6">
                                {alreadyCovered ? (
                                    <div className="py-6 text-center space-y-4">
                                        <div className="size-11 rounded-2xl bg-[#edf6fb] text-[#0f6896] flex items-center justify-center mx-auto">
                                            <CheckCircle2Icon className="size-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <h2 className="buffer-heading text-xl font-semibold text-[#162633]">
                                                Your workspace is already on {getPlanLimits(user.plan).shortLabel}
                                            </h2>
                                            <p className="text-xs sm:text-sm text-[#5e7180] max-w-md mx-auto">
                                                {user.plan === "pro"
                                                    ? "You already have all PostRelay Pro features unlocked. Select Studio on the left to upgrade to 5 seats and 2,000 AI credits/mo."
                                                    : "You already have access to every feature in PostRelay Studio."}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                                            {user.plan === "pro" && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPlan("agency")}
                                                    className="px-5 py-2.5 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold transition-colors"
                                                >
                                                    Upgrade to Studio
                                                </button>
                                            )}
                                            <Link
                                                to="/dashboard"
                                                className="px-5 py-2.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs font-semibold transition-colors"
                                            >
                                                Go to Dashboard
                                            </Link>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {/* Payment Provider Tabs */}
                                        <div className="space-y-3">
                                            <div className="text-xs font-semibold uppercase tracking-wider text-[#5e7180]">
                                                Payment method
                                            </div>
                                            <div className="grid grid-cols-2 gap-2.5">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setProvider("stripe");
                                                        setError(null);
                                                    }}
                                                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
                                                        provider === "stripe"
                                                            ? "bg-[#162633] text-white border-[#162633]"
                                                            : "bg-white text-[#3d4e5c] border-[#dce6ee] hover:border-[#9ebbd0]"
                                                    }`}
                                                >
                                                    <CreditCardIcon
                                                        className={`size-4 ${
                                                            provider === "stripe" ? "text-[#8ce0ff]" : "text-[#5e7180]"
                                                        }`}
                                                    />
                                                    <span>Card (Stripe)</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setProvider("cryptomus");
                                                        setError(null);
                                                    }}
                                                    className={`flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border text-xs sm:text-sm font-semibold transition-all ${
                                                        provider === "cryptomus"
                                                            ? "bg-[#162633] text-white border-[#162633]"
                                                            : "bg-white text-[#3d4e5c] border-[#dce6ee] hover:border-[#9ebbd0]"
                                                    }`}
                                                >
                                                    <CoinsIcon
                                                        className={`size-4 ${
                                                            provider === "cryptomus"
                                                                ? "text-[#8ce0ff]"
                                                                : "text-[#5e7180]"
                                                        }`}
                                                    />
                                                    <span>Crypto (Cryptomus)</span>
                                                </button>
                                            </div>
                                        </div>

                                        {error && (
                                            <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                                                <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
                                                <span>{error}</span>
                                            </div>
                                        )}

                                        {provider === "stripe" ? (
                                            <form onSubmit={(e) => void handleStripePay(e)} className="space-y-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="text-[11px] text-[#5e7180]">Quick test cards:</span>
                                                    {[
                                                        { label: "Approve (4242)", num: "4242 4242 4242 4242" },
                                                        { label: "Decline (0002)", num: "4000 0000 0000 0002" },
                                                        { label: "No funds (9995)", num: "4000 0000 0000 9995" },
                                                    ].map((preset) => (
                                                        <button
                                                            key={preset.label}
                                                            type="button"
                                                            onClick={() => {
                                                                setCardNumber(preset.num);
                                                                setError(null);
                                                            }}
                                                            className="px-2.5 py-1 rounded-full bg-[#edf6fb] hover:bg-[#d5f3ff] text-[#0f6896] text-[11px] font-medium transition-colors"
                                                        >
                                                            {preset.label}
                                                        </button>
                                                    ))}
                                                </div>

                                                <div className="space-y-3.5">
                                                    <div>
                                                        <label className="block text-xs font-medium text-[#3d4e5c] mb-1.5">
                                                            Cardholder name
                                                        </label>
                                                        <input
                                                            type="text"
                                                            required
                                                            value={cardName}
                                                            onChange={(e) => setCardName(e.target.value)}
                                                            placeholder="Full name on card"
                                                            className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-xs font-medium text-[#3d4e5c] mb-1.5">
                                                            Card number
                                                        </label>
                                                        <input
                                                            type="text"
                                                            inputMode="numeric"
                                                            required
                                                            value={cardNumber}
                                                            onChange={(e) => {
                                                                setCardNumber(formatCardInput(e.target.value));
                                                                setError(null);
                                                            }}
                                                            placeholder="4242 4242 4242 4242"
                                                            className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162633] outline-[#0f6896]"
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1.5">
                                                                Expiry (MM/YY)
                                                            </label>
                                                            <input
                                                                type="text"
                                                                inputMode="numeric"
                                                                required
                                                                value={cardExpiry}
                                                                onChange={(e) => {
                                                                    setCardExpiry(formatExpiryInput(e.target.value));
                                                                    setError(null);
                                                                }}
                                                                placeholder="12/29"
                                                                className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162633] outline-[#0f6896]"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1.5">
                                                                CVC
                                                            </label>
                                                            <input
                                                                type="text"
                                                                inputMode="numeric"
                                                                required
                                                                maxLength={4}
                                                                value={cardCvc}
                                                                onChange={(e) => {
                                                                    setCardCvc(
                                                                        e.target.value.replace(/\D/g, "").slice(0, 4)
                                                                    );
                                                                    setError(null);
                                                                }}
                                                                placeholder="424"
                                                                className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 font-mono text-sm text-[#162633] outline-[#0f6896]"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <p className="text-[11px] text-[#5e7180] leading-relaxed">
                                                    Upgrades take effect immediately. All plan upgrade charges are final
                                                    and non-refundable.
                                                </p>

                                                <button
                                                    type="submit"
                                                    disabled={submitting}
                                                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-sm font-semibold transition-colors disabled:opacity-55"
                                                >
                                                    <ShieldCheckIcon className="size-4" />
                                                    <span>
                                                        {submitting
                                                            ? "Processing payment..."
                                                            : `Pay $${totalDue.toFixed(2)} and unlock ${planSpec.name}`}
                                                    </span>
                                                </button>
                                            </form>
                                        ) : (
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-xs font-medium text-[#3d4e5c] mb-1.5">
                                                        Select cryptocurrency
                                                    </label>
                                                    <CustomSelect
                                                        value={cryptoCoin}
                                                        onChange={(v) => setCryptoCoin(v as CryptoCoin)}
                                                        ariaLabel="Select crypto currency"
                                                        options={CRYPTO_COINS.map((c) => ({
                                                            value: c.value,
                                                            label: c.label,
                                                            icon: <CoinsIcon className="size-3.5" />,
                                                        }))}
                                                    />
                                                </div>

                                                {cryptoLoading || !activeCryptoDetails ? (
                                                    <div className="rounded-2xl border border-[#dce6ee] bg-white p-6 text-center text-xs text-[#5e7180]">
                                                        Generating {cryptoCoin} invoice...
                                                    </div>
                                                ) : (
                                                    <div className="rounded-2xl border border-[#dce6ee] bg-white p-4 space-y-3 text-xs">
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[#5e7180]">Amount due</span>
                                                            <span className="font-bold text-sm text-[#162633] tabular-nums">
                                                                {activeCryptoDetails.cryptoAmount}{" "}
                                                                {activeCryptoDetails.coin}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[#5e7180]">Network</span>
                                                            <span className="font-semibold text-[#0f6896]">
                                                                {activeCryptoDetails.network}
                                                            </span>
                                                        </div>
                                                        <div className="pt-3 border-t border-[#eef3f7]">
                                                            <div className="text-[11px] text-[#5e7180] mb-1.5">
                                                                Deposit address
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <code className="flex-1 truncate rounded-xl bg-[#f3f7fa] px-3 py-2 text-[11px] text-[#162633]">
                                                                    {activeCryptoDetails.address}
                                                                </code>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        copyAddress(activeCryptoDetails.address)
                                                                    }
                                                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#edf6fb] text-[#0f6896] font-semibold hover:bg-[#d5f3ff]"
                                                                >
                                                                    <CopyIcon className="size-3.5" />
                                                                    {copiedAddr ? "Copied" : "Copy"}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                <p className="text-[11px] text-[#5e7180] leading-relaxed">
                                                    Upgrades take effect immediately upon confirmation. All plan upgrade
                                                    charges are final and non-refundable.
                                                </p>

                                                <button
                                                    type="button"
                                                    disabled={submitting || cryptoLoading}
                                                    onClick={() => void handleCryptoConfirm()}
                                                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-sm font-semibold transition-colors disabled:opacity-55"
                                                >
                                                    <ShieldCheckIcon className="size-4" />
                                                    <span>
                                                        {submitting
                                                            ? "Confirming transfer..."
                                                            : `Confirm ${cryptoCoin} payment and unlock ${planSpec.name}`}
                                                    </span>
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
