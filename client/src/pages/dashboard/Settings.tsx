import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ArrowRightIcon,
    CheckCircle2Icon,
    CheckIcon,
    CoinsIcon,
    CreditCardIcon,
    GlobeIcon,
    InfoIcon,
    LayersIcon,
    ReceiptIcon,
    SparklesIcon,
    XIcon,
    ZapIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, type BillingInvoice } from "@/services/api";
import { CustomSelect } from "@/components/ui/CustomSelect";

const PLANS: Array<{
    id: "starter" | "pro" | "agency";
    name: string;
    monthlyUsd: number;
    yearlyMonthlyUsd: number;
    credits: string;
    perks: string[];
}> = [
    {
        id: "starter",
        name: "Starter",
        monthlyUsd: 0,
        yearlyMonthlyUsd: 0,
        credits: "25 AI credits/mo",
        perks: ["3 social channels", "15 scheduled posts/mo", "1 Auto-Engage rule"],
    },
    {
        id: "pro",
        name: "Pro",
        monthlyUsd: 12,
        yearlyMonthlyUsd: 9,
        credits: "200 AI credits/mo",
        perks: [
            "Unlimited channels (no per-channel fee)",
            "Audience Focus Group Pre-Flight",
            "1-to-Many Remix, Gap Autopilot & Evergreen Relay",
        ],
    },
    {
        id: "agency",
        name: "Studio",
        monthlyUsd: 39,
        yearlyMonthlyUsd: 29,
        credits: "2,000 AI credits/mo",
        perks: ["Unlimited channels + 5 seats", "Brand Voice DNA per client", "Priority publishing queue"],
    },
];

const TIMEZONES = [
    "UTC",
    "America/New_York",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Berlin",
    "Asia/Kolkata",
    "Asia/Tokyo",
];

const CRYPTO_COINS: Array<{ value: "USDT" | "BTC" | "ETH" | "SOL"; label: string }> = [
    { value: "USDT", label: "USDT (TRC-20)" },
    { value: "BTC", label: "Bitcoin (BTC)" },
    { value: "ETH", label: "Ethereum (ETH)" },
    { value: "SOL", label: "Solana (SOL)" },
];

const PLAN_RANK: Record<"starter" | "pro" | "agency", number> = {
    starter: 0,
    pro: 1,
    agency: 2,
};

function getPlanLabel(plan: "starter" | "pro" | "agency"): string {
    if (plan === "agency") return "Studio";
    if (plan === "pro") return "Pro";
    return "Starter (Free)";
}

export default function Settings() {
    const { user, setUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [name, setName] = useState(user?.name || "");
    const [timezone, setTimezone] = useState(user?.timezone || "UTC");
    const [brandVoice, setBrandVoice] = useState(
        user?.brand_voice || "Clear, warm, and direct. Practical insights without the hype."
    );
    const [topicBank, setTopicBank] = useState(
        user?.topic_bank || "Product updates, Behind-the-scenes workflow tips, Creator productivity, Customer stories"
    );
    const initialBillingParam = searchParams.get("billing");
    const initialCycleParam = searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
    const [saving, setSaving] = useState(false);
    const [savedMsg, setSavedMsg] = useState<string | null>(
        initialBillingParam === "success"
            ? "Payment confirmed. Your subscription and AI credits are up to date."
            : null
    );
    const [errorMsg, setErrorMsg] = useState<string | null>(
        initialBillingParam === "cancelled" ? "Checkout was cancelled before payment completed." : null
    );

    const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(initialCycleParam);
    const [paymentProvider, setPaymentProvider] = useState<"stripe" | "cryptomus">("stripe");
    const [cryptoCoin, setCryptoCoin] = useState<"USDT" | "BTC" | "ETH" | "SOL">("USDT");
    const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
    const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
    const [pendingDowngrade, setPendingDowngrade] = useState<"starter" | "pro" | null>(null);

    const refreshBilling = () => {
        api.getBillingStatus()
            .then((res) => {
                setInvoices(res.invoices);
            })
            .catch(() => {});
    };

    const redirectAfterPlanChange = useCallback(
        (type: "upgrade" | "downgrade", fromPlan: "starter" | "pro" | "agency", toPlan: "starter" | "pro" | "agency") => {
            const payload = { type, fromPlan, toPlan };
            sessionStorage.setItem("postrelay_plan_change", JSON.stringify(payload));
            window.dispatchEvent(new Event("postrelay:workspace-refresh"));
            navigate(`/dashboard?plan_changed=${type}&plan=${toPlan}`, {
                replace: true,
                state: { planChange: payload },
            });
        },
        [navigate]
    );

    useEffect(() => {
        refreshBilling();
    }, []);

    useEffect(() => {
        if (location.hash === "#billing") {
            requestAnimationFrame(() => {
                document.getElementById("billing")?.scrollIntoView({ behavior: "smooth", block: "start" });
            });
        }
    }, [location.hash]);

    useEffect(() => {
        const billingStatus = searchParams.get("billing");
        if (billingStatus === "success" || billingStatus === "cancelled") {
            if (billingStatus === "success") {
                const previousPlan = user?.plan || "starter";
                api.me()
                    .then((r) => {
                        setUser(r.user);
                        redirectAfterPlanChange("upgrade", previousPlan, r.user.plan);
                    })
                    .catch(() => {
                        setSearchParams({}, { replace: true });
                    });
                return;
            }
            setSearchParams({}, { replace: true });
            return;
        }

        const rawCheckout = searchParams.get("checkout");
        const checkoutPlan: "pro" | "agency" | null =
            rawCheckout === "pro" ? "pro" : rawCheckout === "agency" || rawCheckout === "studio" ? "agency" : null;
        if (checkoutPlan) {
            const cycleParam: "monthly" | "yearly" =
                searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
            navigate(`/checkout?plan=${checkoutPlan}&cycle=${cycleParam}`, { replace: true });
        }
    }, [navigate, redirectAfterPlanChange, searchParams, setSearchParams, setUser, user]);

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSavedMsg(null);
        setErrorMsg(null);
        try {
            const { user: updated } = await api.updateProfile({ name, timezone, brandVoice, topicBank });
            setUser(updated);
            setSavedMsg("Profile & Brand Voice DNA saved.");
            toast.success("Profile & Brand Voice DNA saved.");
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not save profile.";
            setErrorMsg(msg);
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const currentPlan = user?.plan || "starter";

    const handlePlanAction = (planId: "starter" | "pro" | "agency") => {
        setSavedMsg(null);
        setErrorMsg(null);

        // Any downgrade (to Free or Studio -> Pro) opens an explicit feature-loss & no-refund warning modal
        if (PLAN_RANK[planId] < PLAN_RANK[currentPlan]) {
            setPendingDowngrade(planId === "starter" ? "starter" : "pro");
            return;
        }

        if (planId === "starter") return;

        const params = new URLSearchParams({
            plan: planId,
            cycle: billingCycle,
            provider: paymentProvider,
        });
        if (paymentProvider === "cryptomus") {
            params.set("coin", cryptoCoin);
        }
        navigate(`/checkout?${params.toString()}`);
    };

    const handleConfirmDowngrade = async () => {
        if (!pendingDowngrade) return;
        const target = pendingDowngrade;
        const previousPlan = currentPlan;
        setCheckoutBusy(target);
        setErrorMsg(null);
        setSavedMsg(null);
        try {
            const { user: updated } = await api.updateProfile({ plan: target });
            setUser(updated);
            setPendingDowngrade(null);
            toast(
                target === "starter"
                    ? "Switched to Starter (Free). Paid features turned off."
                    : "Downgraded to Pro. Studio features turned off."
            );
            redirectAfterPlanChange("downgrade", previousPlan, updated.plan);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not update plan.";
            setErrorMsg(msg);
            toast.error(msg);
        } finally {
            setCheckoutBusy(null);
        }
    };

    const handleCompletePendingInvoice = async (invoiceId: string) => {
        setErrorMsg(null);
        setCheckoutBusy("confirm");
        try {
            const previousPlan = currentPlan;
            const { user: updated } = await api.completeTestInvoice(invoiceId);
            setUser(updated);
            refreshBilling();
            toast.success(`Upgraded to PostRelay ${getPlanLabel(updated.plan)}.`);
            redirectAfterPlanChange("upgrade", previousPlan, updated.plan);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not complete pending invoice.";
            setErrorMsg(msg);
            toast.error(msg);
        } finally {
            setCheckoutBusy(null);
        }
    };

    const handleCancelInvoice = async (invoiceId: string) => {
        try {
            await api.cancelInvoice(invoiceId);
            refreshBilling();
            toast("Pending invoice cancelled.");
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not cancel invoice.";
            setErrorMsg(msg);
            toast.error(msg);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="buffer-heading text-3xl font-semibold">Workspace Settings</h1>
                <p className="text-sm text-[#5e7180] mt-1">
                    Manage your profile, Brand Voice DNA, and workspace billing.
                </p>
            </div>

            {savedMsg && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#d4f7ea] border border-[#a8e9d2] px-4 py-2.5 text-sm text-[#116b52]">
                    <CheckCircle2Icon className="size-4 shrink-0" />
                    <span>{savedMsg}</span>
                </div>
            )}

            {errorMsg && (
                <div className="inline-flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* Profile & Brand Voice */}
            <form
                onSubmit={handleSaveProfile}
                className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-6 space-y-5"
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="buffer-heading text-xl font-semibold">Profile &amp; Brand Voice</h2>
                        <p className="text-xs text-[#5e7180] mt-0.5">
                            Set your workspace identity, timezone, and writing voice for AI drafting.
                        </p>
                    </div>
                    <button
                        type="submit"
                        disabled={saving}
                        className="self-start sm:self-center px-5 py-2.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                        {saving ? "Saving..." : "Save Profile & Voice"}
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Full Name</label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Email</label>
                            <input
                                type="email"
                                disabled
                                value={user?.email || ""}
                                className="w-full rounded-xl border border-[#d9e4ec] bg-[#e9f0f5] px-3.5 py-2.5 text-sm text-[#5e7180]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Timezone</label>
                            <CustomSelect
                                value={timezone}
                                onChange={setTimezone}
                                ariaLabel="Select timezone"
                                options={TIMEZONES.map((tz) => ({
                                    value: tz,
                                    label: tz.replace("_", " "),
                                    icon: <GlobeIcon className="size-3.5" />,
                                }))}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">
                                Brand Voice DNA
                            </label>
                            <textarea
                                rows={4}
                                value={brandVoice}
                                onChange={(e) => setBrandVoice(e.target.value)}
                                className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896] leading-relaxed"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">
                                Autopilot Topic Bank
                                <span className="text-[#5e7180] font-normal"> (comma-separated)</span>
                            </label>
                            <input
                                type="text"
                                value={topicBank}
                                onChange={(e) => setTopicBank(e.target.value)}
                                className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>
                    </div>
                </div>
            </form>

            {/* Subscription & Checkout Section (Stripe + Cryptomus) */}
            <div id="billing" className="scroll-mt-24 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <h2 className="buffer-heading text-xl font-semibold">Subscription &amp; Checkout</h2>
                        <p className="text-xs text-[#5e7180] mt-0.5">
                            Pay with card via Stripe or settle in crypto (USDT, BTC, ETH, SOL) via Cryptomus.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Billing Cycle Toggle */}
                        <div className="inline-flex rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-0.5">
                            <button
                                type="button"
                                onClick={() => setBillingCycle("monthly")}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                    billingCycle === "monthly"
                                        ? "bg-white text-[#162633] shadow-2xs"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                Monthly
                            </button>
                            <button
                                type="button"
                                onClick={() => setBillingCycle("yearly")}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                    billingCycle === "yearly"
                                        ? "bg-white text-[#162633] shadow-2xs"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                Yearly <span className="text-[#0f6896] font-semibold">-25%</span>
                            </button>
                        </div>

                        {/* Payment Method Switcher: Stripe vs Cryptomus */}
                        <div className="inline-flex rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-0.5">
                            <button
                                type="button"
                                onClick={() => setPaymentProvider("stripe")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    paymentProvider === "stripe"
                                        ? "bg-[#162633] text-white"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                <CreditCardIcon className="size-3.5" />
                                Stripe
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentProvider("cryptomus")}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    paymentProvider === "cryptomus"
                                        ? "bg-[#162633] text-white"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                <CoinsIcon className="size-3.5" />
                                Cryptomus
                            </button>
                        </div>

                        {paymentProvider === "cryptomus" && (
                            <div className="w-44">
                                <CustomSelect
                                    value={cryptoCoin}
                                    onChange={(v) => setCryptoCoin(v as "USDT" | "BTC" | "ETH" | "SOL")}
                                    ariaLabel="Select crypto currency"
                                    options={CRYPTO_COINS.map((c) => ({
                                        value: c.value,
                                        label: c.label,
                                        icon: <CoinsIcon className="size-3.5" />,
                                    }))}
                                />
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {PLANS.map((p) => {
                        const isCurrent = currentPlan === p.id;
                        const isUpgrade = PLAN_RANK[p.id] > PLAN_RANK[currentPlan];
                        const isDowngrade = PLAN_RANK[p.id] < PLAN_RANK[currentPlan];
                        const unitPrice = billingCycle === "yearly" ? p.yearlyMonthlyUsd : p.monthlyUsd;
                        const totalBilled = billingCycle === "yearly" ? unitPrice * 12 : unitPrice;
                        const isBusy = checkoutBusy === p.id;

                        const buttonLabel = isCurrent
                            ? "Current Plan"
                            : isBusy
                              ? isDowngrade
                                  ? "Updating plan..."
                                  : "Creating invoice..."
                              : p.id === "starter"
                                ? "Switch to Free"
                                : isDowngrade
                                  ? `Downgrade to ${p.name}`
                                  : paymentProvider === "cryptomus"
                                    ? `Upgrade to ${p.name} (${cryptoCoin})`
                                    : `Upgrade to ${p.name}`;

                        return (
                            <div
                                key={p.id}
                                className={`rounded-2xl border p-5 flex flex-col gap-4 transition-all ${
                                    isCurrent
                                        ? "border-[#162633] bg-[#162633] text-white shadow-lg shadow-[#162633]/15"
                                        : "border-[#d9e4ec] bg-white text-[#162633]"
                                }`}
                            >
                                <div>
                                    <div
                                        className={`text-xs font-semibold uppercase tracking-wider ${
                                            isCurrent ? "text-[#8ce0ff]" : "text-[#0f6896]"
                                        }`}
                                    >
                                        {p.name}
                                    </div>
                                    <div className="text-2xl font-bold mt-1">
                                        {unitPrice === 0 ? "Free" : `$${unitPrice}/mo`}
                                    </div>
                                    <div className={`text-xs mt-0.5 ${isCurrent ? "text-[#9bb3c5]" : "text-[#5e7180]"}`}>
                                        {unitPrice === 0
                                            ? p.credits
                                            : billingCycle === "yearly"
                                              ? `$${totalBilled} billed yearly · ${p.credits}`
                                              : p.credits}
                                    </div>
                                </div>
                                <ul
                                    className={`space-y-1.5 text-xs flex-1 ${
                                        isCurrent ? "text-[#d0e2ee]" : "text-[#3d4e5c]"
                                    }`}
                                >
                                    {p.perks.map((perk) => (
                                        <li key={perk} className="flex items-center gap-2">
                                            <CheckIcon
                                                className={`size-3.5 shrink-0 ${
                                                    isCurrent ? "text-[#8ce0ff]" : "text-[#0f6896]"
                                                }`}
                                            />
                                            <span>{perk}</span>
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    disabled={isCurrent || Boolean(checkoutBusy)}
                                    onClick={() => void handlePlanAction(p.id)}
                                    className={`w-full py-2.5 rounded-full text-xs font-semibold transition-colors ${
                                        isCurrent
                                            ? "bg-[#8ce0ff]/20 text-[#8ce0ff] border border-[#8ce0ff]/35 cursor-default"
                                            : isUpgrade
                                              ? "bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] disabled:opacity-50"
                                              : "bg-[#f3f7fa] hover:bg-[#e7eff5] text-[#3d4e5c] border border-[#d4e1eb] disabled:opacity-50"
                                    }`}
                                >
                                    {buttonLabel}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Billing History */}
            <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <ReceiptIcon className="size-4 text-[#0f6896]" />
                        <h2 className="buffer-heading text-lg font-semibold">Invoices &amp; Payment History</h2>
                    </div>
                    <span className="text-xs text-[#5e7180]">{invoices.length} records</span>
                </div>

                {invoices.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#d9e4ec] bg-[#f3f7fa] p-6 text-center text-xs text-[#5e7180]">
                        No invoices yet. Choose a plan above to upgrade your workspace.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-[#e4edf3] text-[#5e7180]">
                                    <th className="pb-2.5 font-medium">Plan</th>
                                    <th className="pb-2.5 font-medium">Method</th>
                                    <th className="pb-2.5 font-medium">Amount</th>
                                    <th className="pb-2.5 font-medium">Status</th>
                                    <th className="pb-2.5 font-medium">Date</th>
                                    <th className="pb-2.5 font-medium text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#eef3f7]">
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="text-[#162633]">
                                        <td className="py-3 font-semibold capitalize">
                                            {inv.plan === "agency" ? "Studio" : inv.plan}{" "}
                                            <span className="font-normal text-[#5e7180]">({inv.billingCycle})</span>
                                        </td>
                                        <td className="py-3">
                                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#f3f7fa] border border-[#dce6ee] font-medium">
                                                {inv.provider === "stripe"
                                                    ? "Stripe"
                                                    : `Cryptomus (${inv.cryptoCurrency || "USDT"})`}
                                            </span>
                                        </td>
                                        <td className="py-3 font-semibold tabular-nums">${inv.amountUsd.toFixed(2)}</td>
                                        <td className="py-3">
                                            <span
                                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                                    inv.status === "paid"
                                                        ? "bg-[#d4f7ea] text-[#116b52]"
                                                        : inv.status === "pending"
                                                          ? "bg-amber-50 text-amber-700 border border-amber-200"
                                                          : inv.status === "failed"
                                                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                                                            : "bg-slate-100 text-slate-600"
                                                }`}
                                            >
                                                {inv.status}
                                            </span>
                                        </td>
                                        <td className="py-3 text-[#5e7180] whitespace-nowrap">
                                            {new Date(inv.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="py-3 text-right whitespace-nowrap">
                                            {inv.status === "pending" ? (
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleCompletePendingInvoice(inv.id)}
                                                        className="text-[#0f6896] hover:underline font-semibold"
                                                    >
                                                        Complete payment
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleCancelInvoice(inv.id)}
                                                        className="text-[#5e7180] hover:text-rose-600"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="text-[#5e7180] font-mono text-[11px]">
                                                    {inv.externalId?.slice(0, 14) || inv.id.slice(0, 8)}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Downgrade / Switch to Free Confirmation Modal */}
            {pendingDowngrade && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162633]/55 backdrop-blur-xs p-4">
                    <div className="w-full max-w-[460px] rounded-3xl bg-white shadow-[0_32px_80px_-24px_rgba(22,38,51,0.42)] ring-1 ring-[#162633]/8 p-6 sm:p-7 space-y-5">
                        {/* Top Plan Transition Strip + Close */}
                        <div className="flex items-center justify-between gap-3">
                            <div className="inline-flex items-center gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#162633] text-[#8ce0ff]">
                                    {getPlanLabel(currentPlan)}
                                </span>
                                <ArrowRightIcon className="size-3.5 text-[#7c92a2]" />
                                <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#f3f7fa] text-[#3d4e5c] border border-[#dce6ee]">
                                    {pendingDowngrade === "starter" ? "Free" : "Pro"}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPendingDowngrade(null)}
                                className="size-8 rounded-full flex items-center justify-center text-[#5e7180] hover:text-[#162633] hover:bg-[#f3f7fa] transition-colors"
                                aria-label="Close modal"
                            >
                                <XIcon className="size-4" />
                            </button>
                        </div>

                        {/* Editorial Heading */}
                        <div className="space-y-1.5">
                            <h3 className="buffer-heading text-xl font-semibold text-[#162633]">
                                {pendingDowngrade === "starter"
                                    ? "Move workspace to Free?"
                                    : "Move workspace to Pro?"}
                            </h3>
                            <p className="text-xs text-[#5e7180] leading-relaxed">
                                Your limits update right away and the features below will turn off immediately.
                            </p>
                        </div>

                        {/* Structured Limit & Feature Delta Card */}
                        <div className="rounded-2xl bg-[#f7fafc] border border-[#e3ecf2] divide-y divide-[#e8f0f5] text-xs">
                            {pendingDowngrade === "starter" ? (
                                <>
                                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                                        <span className="inline-flex items-center gap-2 text-[#3d4e5c] font-medium">
                                            <LayersIcon className="size-3.5 text-[#5e7180]" />
                                            Social channels
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <span className="text-[#8ea1b0] line-through">Unlimited</span>
                                            <ArrowRightIcon className="size-3 text-[#8ea1b0]" />
                                            <span className="font-semibold text-[#162633]">3 max</span>
                                        </span>
                                    </div>
                                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                                        <span className="inline-flex items-center gap-2 text-[#3d4e5c] font-medium">
                                            <SparklesIcon className="size-3.5 text-[#5e7180]" />
                                            Monthly AI credits
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <span className="text-[#8ea1b0] line-through">
                                                {currentPlan === "agency" ? "2,000" : "200"}
                                            </span>
                                            <ArrowRightIcon className="size-3 text-[#8ea1b0]" />
                                            <span className="font-semibold text-[#162633]">25 / mo</span>
                                        </span>
                                    </div>
                                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                                        <span className="inline-flex items-center gap-2 text-[#3d4e5c] font-medium">
                                            <ZapIcon className="size-3.5 text-[#5e7180]" />
                                            Auto-Engage rules
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <span className="text-[#8ea1b0] line-through">Unlimited</span>
                                            <ArrowRightIcon className="size-3 text-[#8ea1b0]" />
                                            <span className="font-semibold text-[#162633]">1 rule</span>
                                        </span>
                                    </div>
                                    <div className="px-4 py-3 space-y-2">
                                        <div className="text-[11px] font-medium text-[#5e7180]">
                                            Turned off immediately
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[
                                                "Audience Pre-Flight",
                                                "1-to-Many Remix",
                                                "Gap Autopilot",
                                                "Evergreen Relay",
                                                ...(currentPlan === "agency"
                                                    ? ["5 Team Seats", "Priority Queue"]
                                                    : []),
                                            ].map((feat) => (
                                                <span
                                                    key={feat}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e2ebf1] text-[11px] font-medium text-[#5e7180]"
                                                >
                                                    <XIcon className="size-2.5 text-[#8ea1b0]" />
                                                    {feat}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                                        <span className="inline-flex items-center gap-2 text-[#3d4e5c] font-medium">
                                            <SparklesIcon className="size-3.5 text-[#5e7180]" />
                                            Monthly AI credits
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <span className="text-[#8ea1b0] line-through">2,000</span>
                                            <ArrowRightIcon className="size-3 text-[#8ea1b0]" />
                                            <span className="font-semibold text-[#162633]">200 / mo</span>
                                        </span>
                                    </div>
                                    <div className="px-4 py-3 space-y-2">
                                        <div className="text-[11px] font-medium text-[#5e7180]">
                                            Turned off immediately
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {["5 Team Seats", "Client Brand Voice DNA", "Priority Queue"].map(
                                                (feat) => (
                                                    <span
                                                        key={feat}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#e2ebf1] text-[11px] font-medium text-[#5e7180]"
                                                    >
                                                        <XIcon className="size-2.5 text-[#8ea1b0]" />
                                                        {feat}
                                                    </span>
                                                )
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Understated Billing Policy Note */}
                        <div className="flex items-start gap-2.5 text-[11.5px] text-[#5e7180] leading-relaxed px-1">
                            <InfoIcon className="size-3.5 text-[#0f6896] shrink-0 mt-0.5" />
                            <span>
                                <strong className="text-[#162633] font-semibold">No refunds.</strong> Switching plans
                                does not refund charges or unused time from your current billing period.
                            </span>
                        </div>

                        {/* Refined Action Row */}
                        <div className="flex items-center gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setPendingDowngrade(null)}
                                className="flex-1 py-2.5 rounded-full bg-[#162633] hover:bg-[#20374a] text-white text-xs font-semibold transition-colors"
                            >
                                Keep {getPlanLabel(currentPlan)}
                            </button>
                            <button
                                type="button"
                                disabled={Boolean(checkoutBusy)}
                                onClick={() => void handleConfirmDowngrade()}
                                className="px-5 py-2.5 rounded-full border border-[#d6e2ec] bg-white hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-[#3d4e5c] text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                                {checkoutBusy
                                    ? "Switching..."
                                    : pendingDowngrade === "starter"
                                      ? "Switch to Free"
                                      : "Downgrade to Pro"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
