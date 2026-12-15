import { useState } from "react";
import { ArrowRightIcon, CheckIcon, SparklesIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

interface PlanFeature {
    label: string;
    unique?: boolean;
}

interface PlanSpec {
    id: string;
    name: string;
    tagline: string;
    monthly: number;
    yearly: number;
    highlight: boolean;
    badge?: string;
    cta: string;
    features: PlanFeature[];
}

const PLANS: PlanSpec[] = [
    {
        id: "starter",
        name: "Starter",
        tagline: "For solo creators building a calm weekly rhythm.",
        monthly: 0,
        yearly: 0,
        highlight: false,
        cta: "Start for free",
        features: [
            { label: "3 social channels included" },
            { label: "15 scheduled posts / month" },
            { label: "25 AI Studio credits / month" },
            { label: "1 AI Auto-Engage rule", unique: true },
            { label: "Visual calendar & queue" },
        ],
    },
    {
        id: "pro",
        name: "Pro",
        tagline: "Unlimited channels + full AI automation for one flat price.",
        monthly: 12,
        yearly: 9,
        highlight: true,
        badge: "Most popular",
        cta: "Get started with Pro",
        features: [
            { label: "Unlimited social channels" },
            { label: "Unlimited scheduled posts & auto-publishing" },
            { label: "Live Audience Focus Group (4-persona Pre-Flight)", unique: true },
            { label: "1-to-Many Platform Remix", unique: true },
            { label: "Calendar Gap Autopilot + Brand Voice DNA", unique: true },
            { label: "Evergreen Relay auto-recycling & Auto-Engage rules", unique: true },
        ],
    },
    {
        id: "studio",
        name: "Studio",
        tagline: "For agencies and teams running multiple brands at once.",
        monthly: 39,
        yearly: 29,
        highlight: false,
        cta: "Get started with Studio",
        features: [
            { label: "Everything in Pro, plus 5 team seats" },
            { label: "2,000 AI Studio & Remix credits / month" },
            { label: "Dedicated Brand Voice DNA per client", unique: true },
            { label: "Unlimited Auto-Engage & Evergreen queues", unique: true },
            { label: "Priority human support" },
        ],
    },
];

const CHANNEL_COUNTS = [3, 5, 8, 12] as const;

export default function Pricing() {
    const { user } = useAuth();
    const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");
    const [channels, setChannels] = useState<(typeof CHANNEL_COUNTS)[number]>(5);

    const getPlanDestination = (planId: string): string => {
        if (planId === "starter") {
            return user ? "/dashboard" : "/login?mode=signup&plan=starter";
        }
        const apiPlan = planId === "studio" ? "agency" : "pro";
        const checkoutPath = `/dashboard/settings?checkout=${apiPlan}&cycle=${billing}&from=pricing`;
        if (user) {
            return checkoutPath;
        }
        return `/login?mode=signup&plan=${apiPlan}&cycle=${billing}&next=${encodeURIComponent(checkoutPath)}`;
    };

    const proPrice = billing === "yearly" ? 9 : 12;
    const perChannelCost = channels * 12; // typical $12/channel team tier
    const annualSavings = Math.max(0, (perChannelCost - proPrice) * 12);

    return (
        <section id="pricing" className="py-16 sm:py-20 lg:py-24 bg-[#f3f7fa]">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
                {/* Editorial Header + Billing Toggle */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
                    <div className="max-w-xl">
                        <div className="mb-3 buffer-eyebrow text-[#5e7180]">Pricing</div>
                        <h2 className="buffer-heading text-[length:var(--step-3)]">
                            Flat pricing. Zero per-channel tax.
                        </h2>
                        <p className="mt-3 text-[length:var(--step-0)] leading-[1.5] text-[#3d4e5c]">
                            Other tools charge per connected profile. PostRelay gives you unlimited channels and real AI automation at one predictable rate.
                        </p>
                    </div>

                    {/* Billing Segmented Toggle */}
                    <div className="inline-flex items-center p-1 rounded-full bg-[#fbfdfe] border border-[#d9e4ec] shadow-xs self-start lg:self-end shrink-0">
                        <button
                            type="button"
                            onClick={() => setBilling("monthly")}
                            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                                billing === "monthly"
                                    ? "bg-[#162633] text-white"
                                    : "text-[#3d4e5c] hover:text-[#162633]"
                            }`}
                        >
                            Monthly
                        </button>
                        <button
                            type="button"
                            onClick={() => setBilling("yearly")}
                            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                                billing === "yearly"
                                    ? "bg-[#162633] text-white"
                                    : "text-[#3d4e5c] hover:text-[#162633]"
                            }`}
                        >
                            <span>Yearly</span>
                            <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                                    billing === "yearly"
                                        ? "bg-[#8ce0ff] text-[#162633]"
                                        : "bg-[#edf6fb] text-[#0f6896]"
                                }`}
                            >
                                -25%
                            </span>
                        </button>
                    </div>
                </div>

                {/* Compact Interactive Per-Channel Savings Bar */}
                <div className="mb-10 rounded-2xl bg-[#fbfdfe] border border-[#dce6ee] px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-semibold text-[#162633]">Channels you manage:</span>
                        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f3f7fa] border border-[#e2ebf1]">
                            {CHANNEL_COUNTS.map((count) => (
                                <button
                                    key={count}
                                    type="button"
                                    onClick={() => setChannels(count)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                                        channels === count
                                            ? "bg-[#162633] text-white"
                                            : "text-[#5e7180] hover:text-[#162633]"
                                    }`}
                                >
                                    {count}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                        <span className="text-[#5e7180]">
                            Per-channel tools:{" "}
                            <span className="line-through font-medium text-[#3d4e5c]">${perChannelCost}/mo</span>
                        </span>
                        <span className="text-[#162633] font-semibold">
                            PostRelay Pro: <span className="text-[#0f6896]">${proPrice}/mo</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0f6896] bg-[#edf6fb] border border-[#cde7f6] px-2.5 py-1 rounded-full">
                            Save ${annualSavings}/yr
                        </span>
                    </div>
                </div>

                {/* 3 Modern Pricing Tiers */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    {PLANS.map((plan) => {
                        const displayPrice = billing === "yearly" ? plan.yearly : plan.monthly;
                        const isFree = displayPrice === 0;

                        return (
                            <div
                                key={plan.id}
                                className={`relative rounded-3xl p-7 sm:p-8 flex flex-col justify-between gap-7 transition-all ${
                                    plan.highlight
                                        ? "bg-[#162633] text-[#fbfdfe] shadow-[0_24px_60px_-20px_rgba(22,38,51,0.45)] ring-1 ring-[#8ce0ff]/35"
                                        : "bg-[#fbfdfe] text-[#162633] border border-[#dce6ee] shadow-raised"
                                }`}
                            >
                                <div className="space-y-6">
                                    {/* Plan Header */}
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div
                                                className={`text-sm font-semibold ${
                                                    plan.highlight ? "text-[#8ce0ff]" : "text-[#0f6896]"
                                                }`}
                                            >
                                                {plan.name}
                                            </div>
                                            <p
                                                className={`text-xs mt-1 leading-[1.5] ${
                                                    plan.highlight ? "text-[#a9c0d1]" : "text-[#5e7180]"
                                                }`}
                                            >
                                                {plan.tagline}
                                            </p>
                                        </div>
                                        {plan.badge && (
                                            <span className="shrink-0 bg-[#8ce0ff] text-[#162633] text-[11px] font-semibold px-3 py-1 rounded-full">
                                                {plan.badge}
                                            </span>
                                        )}
                                    </div>

                                    {/* Price Row */}
                                    <div className="pb-6 border-b border-current/10">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="buffer-heading text-[length:var(--step-4)] font-semibold !text-inherit tracking-tight">
                                                {isFree ? "Free" : `$${displayPrice}`}
                                            </span>
                                            {!isFree && (
                                                <span
                                                    className={`text-xs font-medium ${
                                                        plan.highlight ? "text-[#9cb6c9]" : "text-[#5e7180]"
                                                    }`}
                                                >
                                                    /month {billing === "yearly" ? "· billed yearly" : ""}
                                                </span>
                                            )}
                                        </div>
                                        <div
                                            className={`text-[11px] mt-1.5 ${
                                                plan.highlight ? "text-[#8ce0ff]/90" : "text-[#5e7180]"
                                            }`}
                                        >
                                            {isFree
                                                ? "Free forever · 3 channels included"
                                                : "Flat workspace rate · Unlimited channels"}
                                        </div>
                                    </div>

                                    {/* Feature List */}
                                    <ul className="space-y-3">
                                        {plan.features.map((f) => (
                                            <li
                                                key={f.label}
                                                className="flex items-start gap-2.5 text-sm leading-[1.45]"
                                            >
                                                <span
                                                    className={`mt-0.5 size-4.5 rounded-full flex items-center justify-center shrink-0 ${
                                                        f.unique
                                                            ? plan.highlight
                                                                ? "bg-[#8ce0ff]/20 text-[#8ce0ff]"
                                                                : "bg-[#edf6fb] text-[#0f6896]"
                                                            : plan.highlight
                                                              ? "bg-white/10 text-[#d0e2ee]"
                                                              : "bg-[#f3f7fa] text-[#3d4e5c]"
                                                    }`}
                                                >
                                                    {f.unique ? (
                                                        <SparklesIcon className="size-2.5" />
                                                    ) : (
                                                        <CheckIcon className="size-2.5 stroke-[2.75]" />
                                                    )}
                                                </span>
                                                <span
                                                    className={
                                                        plan.highlight ? "text-[#e5f0f7]" : "text-[#2c3f4e]"
                                                    }
                                                >
                                                    {f.label}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* CTA Button */}
                                <Link
                                    to={getPlanDestination(plan.id)}
                                    className={`inline-flex items-center justify-center gap-2 font-semibold text-sm px-6 py-3.5 rounded-full transition-colors ${
                                        plan.highlight
                                            ? "bg-[#8ce0ff] text-[#162633] hover:bg-[#64d2ff]"
                                            : "bg-[#162633] text-white hover:bg-[#20374a]"
                                    }`}
                                >
                                    <span>{plan.cta}</span>
                                    <ArrowRightIcon className="size-4" />
                                </Link>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
