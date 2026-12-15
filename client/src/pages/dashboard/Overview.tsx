import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ArrowRightIcon,
    ArrowUpRightIcon,
    CalendarClockIcon,
    CheckCircle2Icon,
    CheckIcon,
    ClockIcon,
    LayersIcon,
    LightbulbIcon,
    LockIcon,
    MinusIcon,
    PlusIcon,
    RefreshCwIcon,
    Repeat2Icon,
    SendIcon,
    SparklesIcon,
    UsersIcon,
    XIcon,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiX } from "@icons-pack/react-simple-icons";
import {
    api,
    type ActivityItem,
    type DashboardStatsResponse,
    type IdeaItem,
    type PlatformId,
    type SocialAccount,
} from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { getPlanLimits, isPaidPlan, type PlanTier } from "@/config/plans";
import { PlatformBadge } from "@/components/ui/PlatformBadge";

function MiniLinkedIn({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

function ChannelGlyph({ platform }: { platform: PlatformId }) {
    if (platform === "twitter") return <SiX className="size-3 text-[#162633]" />;
    if (platform === "instagram") return <SiInstagram className="size-3.5 text-[#162633]" />;
    if (platform === "facebook") return <SiFacebook className="size-3.5 text-[#162633]" />;
    return <MiniLinkedIn className="size-3.5 text-[#162633]" />;
}

function timeAgo(iso: string): string {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

interface PlanChangeNotice {
    type: "upgrade" | "downgrade";
    fromPlan?: PlanTier;
    toPlan: PlanTier;
}

function normalizePlanTier(raw: string | null | undefined): PlanTier | null {
    if (raw === "starter") return "starter";
    if (raw === "pro") return "pro";
    if (raw === "agency" || raw === "studio") return "agency";
    return null;
}

function readInitialPlanChange(
    state: unknown,
    searchParams: URLSearchParams
): PlanChangeNotice | null {
    const stateChange = (state as { planChange?: PlanChangeNotice; subscribedPlan?: string } | null);
    if (stateChange?.planChange) return stateChange.planChange;
    const legacyStatePlan = normalizePlanTier(stateChange?.subscribedPlan);
    if (legacyStatePlan && legacyStatePlan !== "starter") {
        return { type: "upgrade", toPlan: legacyStatePlan };
    }

    const changeType = searchParams.get("plan_changed");
    const queryPlan = normalizePlanTier(searchParams.get("plan"));
    if ((changeType === "upgrade" || changeType === "downgrade") && queryPlan) {
        return { type: changeType, toPlan: queryPlan };
    }

    const legacySubscribed = normalizePlanTier(searchParams.get("subscribed"));
    if (legacySubscribed && legacySubscribed !== "starter") {
        return { type: "upgrade", toPlan: legacySubscribed };
    }

    try {
        const stored = sessionStorage.getItem("postrelay_plan_change");
        if (stored) {
            const parsed = JSON.parse(stored) as Partial<PlanChangeNotice>;
            const plan = normalizePlanTier(parsed.toPlan);
            if ((parsed.type === "upgrade" || parsed.type === "downgrade") && plan) {
                return { type: parsed.type, fromPlan: normalizePlanTier(parsed.fromPlan) || undefined, toPlan: plan };
            }
        }
    } catch {
        // ignore malformed storage
    }

    const legacyStored = normalizePlanTier(sessionStorage.getItem("postrelay_just_subscribed"));
    if (legacyStored && legacyStored !== "starter") {
        return { type: "upgrade", toPlan: legacyStored };
    }
    return null;
}

export default function Overview() {
    const { user, setUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [planBanner, setPlanBanner] = useState<PlanChangeNotice | null>(() =>
        readInitialPlanChange(location.state, searchParams)
    );

    const [data, setData] = useState<DashboardStatsResponse | null>(null);
    const [activities, setActivities] = useState<ActivityItem[]>([]);
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [ideas, setIdeas] = useState<IdeaItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [publishingId, setPublishingId] = useState<string | null>(null);
    const [savingGoal, setSavingGoal] = useState(false);
    const [quickIdea, setQuickIdea] = useState("");
    const [savingIdea, setSavingIdea] = useState(false);

    const load = async () => {
        try {
            const [statsRes, actRes, accRes, ideaRes] = await Promise.all([
                api.getDashboardStats(),
                api.getActivity(7),
                api.getAccounts(),
                api.getIdeas(),
            ]);
            setData(statsRes);
            setActivities(actRes.activities);
            setAccounts(accRes.accounts);
            setIdeas(ideaRes.ideas);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (sessionStorage.getItem("postrelay_plan_change")) {
            sessionStorage.removeItem("postrelay_plan_change");
        }
        if (sessionStorage.getItem("postrelay_just_subscribed")) {
            sessionStorage.removeItem("postrelay_just_subscribed");
        }
        if (searchParams.has("subscribed") || searchParams.has("plan_changed") || searchParams.has("plan")) {
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        let active = true;
        Promise.all([api.getDashboardStats(), api.getActivity(7), api.getAccounts(), api.getIdeas()])
            .then(([statsRes, actRes, accRes, ideaRes]) => {
                if (!active) return;
                setData(statsRes);
                setActivities(actRes.activities);
                setAccounts(accRes.accounts);
                setIdeas(ideaRes.ideas);
            })
            .catch((err) => console.error(err))
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handlePublishNow = async (postId: string) => {
        setPublishingId(postId);
        try {
            await api.publishPostNow(postId);
            toast.success("Post published.");
            await load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not publish post.");
        } finally {
            setPublishingId(null);
        }
    };

    const handleAdjustGoal = async (delta: -1 | 1) => {
        const currentGoal = data?.consistency?.weeklyGoal ?? user?.weekly_goal ?? 5;
        const nextGoal = Math.min(21, Math.max(1, currentGoal + delta));
        if (nextGoal === currentGoal) return;
        setSavingGoal(true);
        try {
            const { user: updated } = await api.updateProfile({ weeklyGoal: nextGoal });
            setUser(updated);
            setData((prev) =>
                prev && prev.consistency
                    ? { ...prev, consistency: { ...prev.consistency, weeklyGoal: nextGoal } }
                    : prev
            );
            toast.success(`Weekly target updated to ${nextGoal} posts.`);
        } finally {
            setSavingGoal(false);
        }
    };

    const handleQuickIdea = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickIdea.trim()) return;
        setSavingIdea(true);
        try {
            const { idea } = await api.createIdea({ title: quickIdea.trim(), tag: "General", status: "unassigned" });
            setIdeas((prev) => [idea, ...prev]);
            setQuickIdea("");
            toast.success("Idea saved to your board.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not save idea.");
        } finally {
            setSavingIdea(false);
        }
    };

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-10 w-64 bg-[#dce6ee] rounded-xl" />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 space-y-6">
                        <div className="h-44 bg-[#fbfdfe] rounded-2xl border border-[#dce6ee]" />
                        <div className="h-64 bg-[#fbfdfe] rounded-2xl border border-[#dce6ee]" />
                    </div>
                    <div className="lg:col-span-4 space-y-6">
                        <div className="h-60 bg-[#fbfdfe] rounded-2xl border border-[#dce6ee]" />
                        <div className="h-52 bg-[#fbfdfe] rounded-2xl border border-[#dce6ee]" />
                    </div>
                </div>
            </div>
        );
    }

    const stats = data?.stats;
    const consistency = data?.consistency;
    const goalPct = consistency
        ? Math.min(100, Math.round((consistency.postsThisWeek / Math.max(1, consistency.weeklyGoal)) * 100))
        : 0;
    const todayLabel = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
    });
    const planLimits = getPlanLimits(user?.plan);
    const paid = isPaidPlan(user?.plan);

    return (
        <div className="space-y-6 pb-4">
            {/* Plan Upgrade / Downgrade Confirmation Banner */}
            {planBanner && planBanner.type === "upgrade" && planBanner.toPlan !== "starter" && (
                <div className="rounded-2xl bg-[#162633] text-white p-5 sm:p-6 shadow-[0_20px_50px_-24px_rgba(22,38,51,0.45)] ring-1 ring-[#8ce0ff]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#8ce0ff]/15 text-[#8ce0ff]">
                                <SparklesIcon className="size-3" />
                                PostRelay {planBanner.toPlan === "agency" ? "Studio" : "Pro"} Active
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#9bb3c5]">
                                <CheckCircle2Icon className="size-3.5 text-emerald-400" />
                                Plan upgrades are final and non-refundable
                            </span>
                        </div>
                        <div className="text-base sm:text-lg font-semibold">
                            Your {planBanner.toPlan === "agency" ? "Studio" : "Pro"} features are unlocked and ready to use.
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {(planBanner.toPlan === "agency"
                                ? [
                                      "Unlimited channels",
                                      "2,000 AI credits/mo",
                                      "Audience Pre-Flight",
                                      "1-to-Many Platform Remix",
                                      "Calendar Gap Autopilot",
                                      "Evergreen Relay",
                                      "5 team seats",
                                      "Priority publishing queue",
                                  ]
                                : [
                                      "Unlimited channels",
                                      "200 AI credits/mo",
                                      "Audience Pre-Flight",
                                      "1-to-Many Platform Remix",
                                      "Calendar Gap Autopilot",
                                      "Evergreen Relay",
                                  ]
                            ).map((perk) => (
                                <span
                                    key={perk}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-[11px] font-medium text-[#d8e8f3]"
                                >
                                    <CheckIcon className="size-3 text-[#8ce0ff]" />
                                    {perk}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            to="/dashboard/create"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs font-semibold transition-colors"
                        >
                            <span>Open Compose</span>
                            <ArrowRightIcon className="size-3.5" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setPlanBanner(null)}
                            className="p-2 rounded-full text-[#9bb3c5] hover:text-white hover:bg-white/10 transition-colors"
                            aria-label="Dismiss plan notice"
                        >
                            <XIcon className="size-4" />
                        </button>
                    </div>
                </div>
            )}

            {planBanner && planBanner.type === "downgrade" && (
                <div className="rounded-2xl bg-[#fbfdfe] border border-[#cde0ee] p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#162633] text-white">
                                {planBanner.toPlan === "starter" ? "Starter Free Tier Active" : "Pro Plan Active"}
                            </span>
                            <span className="text-[11px] text-[#5e7180]">
                                No refunds apply for the previous billing period
                            </span>
                        </div>
                        <div className="text-base sm:text-lg font-semibold text-[#162633]">
                            {planBanner.toPlan === "starter"
                                ? "Switched to Starter (Free). Paid features have been deactivated."
                                : "Downgraded to Pro. Studio-only features have been deactivated."}
                        </div>
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-[#5e7180] mr-1">Turned off:</span>
                                {(planBanner.toPlan === "starter"
                                    ? [
                                          "Audience Pre-Flight",
                                          "1-to-Many Platform Remix",
                                          "Calendar Gap Autopilot",
                                          "Evergreen Relay",
                                          "Unlimited channels & rules",
                                      ]
                                    : [
                                          "5 team seats",
                                          "Client Brand Voice DNA",
                                          "Priority publishing queue",
                                          "2,000 AI credits/mo",
                                      ]
                                ).map((removed) => (
                                    <span
                                        key={removed}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f3f7fa] border border-[#dce6ee] text-[11px] font-medium text-[#5e7180]"
                                    >
                                        <LockIcon className="size-3 text-[#7c92a2]" />
                                        {removed}
                                    </span>
                                ))}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-[#162633] mr-1">Active limits:</span>
                                {(planBanner.toPlan === "starter"
                                    ? [
                                          "3 social channels",
                                          "15 scheduled posts/mo",
                                          "25 AI credits/mo",
                                          "1 Auto-Engage rule",
                                      ]
                                    : [
                                          "Unlimited channels",
                                          "200 AI credits/mo",
                                          "Audience Pre-Flight",
                                          "1-to-Many Remix & Gap Autopilot",
                                      ]
                                ).map((activeItem) => (
                                    <span
                                        key={activeItem}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#edf6fb] border border-[#cde6f5] text-[11px] font-medium text-[#0f6896]"
                                    >
                                        <CheckIcon className="size-3" />
                                        {activeItem}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            to="/dashboard/settings#billing"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold transition-colors"
                        >
                            <span>Upgrade</span>
                            <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => setPlanBanner(null)}
                            className="p-2 rounded-full text-[#5e7180] hover:text-[#162633] hover:bg-[#f3f7fa] transition-colors"
                            aria-label="Dismiss plan notice"
                        >
                            <XIcon className="size-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Editorial Workspace Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5e7180] mb-1">
                        {todayLabel}
                    </div>
                    <h1 className="buffer-heading text-3xl font-semibold text-[#162633]">
                        Welcome back, {user?.name?.split(" ")[0] || "Creator"}
                    </h1>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        to="/dashboard/posts?view=calendar"
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-full bg-[#fbfdfe] border border-[#dce6ee] text-[#162633] hover:border-[#9ebbd0] transition-colors"
                    >
                        Calendar view
                    </Link>
                    <button
                        type="button"
                        onClick={() => void load()}
                        className="p-2 rounded-full bg-[#fbfdfe] border border-[#dce6ee] text-[#5e7180] hover:text-[#162633] transition-colors"
                        title="Refresh workspace"
                    >
                        <RefreshCwIcon className="size-4" />
                    </button>
                </div>
            </div>

            {/* Asymmetric 8 / 4 Command Center Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT MAIN STAGE (8 cols): Active Paid Toolkit (Pro/Studio only) + Weekly Rhythm + Queue + Quick Capture */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Active Pro / Studio Features Strip (shown only on paid tiers; removed on Starter Free) */}
                    {paid && (
                        <div className="bg-[#fbfdfe] rounded-2xl border border-[#cde0ee] p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#162633] text-[#8ce0ff]">
                                        <SparklesIcon className="size-3" />
                                        {planLimits.shortLabel} Toolkit
                                    </span>
                                    {planLimits.hasStudioTeam && (
                                        <span className="text-[11px] font-medium text-[#0f6896]">
                                            5 team seats · Priority queue
                                        </span>
                                    )}
                                </div>
                                <Link
                                    to="/dashboard/settings#billing"
                                    className="text-xs font-medium text-[#5e7180] hover:text-[#162633]"
                                >
                                    Manage plan
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {[
                                    {
                                        title: "Audience Pre-Flight",
                                        desc: "Score drafts against 4 reader personas before posting",
                                        to: "/dashboard/create",
                                        icon: UsersIcon,
                                    },
                                    {
                                        title: "1-to-Many Platform Remix",
                                        desc: "Turn one idea into native drafts for each channel",
                                        to: "/dashboard/create",
                                        icon: LayersIcon,
                                    },
                                    {
                                        title: "Calendar Gap Autopilot",
                                        desc: "Auto-draft and fill open days on your schedule",
                                        to: "/dashboard/posts",
                                        icon: SparklesIcon,
                                    },
                                    {
                                        title: "Evergreen Relay",
                                        desc: "Rewrite and recycle top posts automatically",
                                        to: "/dashboard/create",
                                        icon: Repeat2Icon,
                                    },
                                ].map((tool) => (
                                    <Link
                                        key={tool.title}
                                        to={tool.to}
                                        className="group rounded-xl border border-[#e3ecf2] bg-[#f6f9fb] hover:bg-white hover:border-[#8ce0ff] p-3.5 flex items-start gap-3 transition-all"
                                    >
                                        <span className="size-8 rounded-lg bg-[#162633] text-[#8ce0ff] flex items-center justify-center shrink-0">
                                            <tool.icon className="size-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-xs font-semibold text-[#162633] group-hover:text-[#0f6896] flex items-center justify-between gap-1">
                                                <span className="truncate">{tool.title}</span>
                                                <ArrowRightIcon className="size-3 shrink-0 text-[#7c92a2] group-hover:text-[#0f6896] transition-transform group-hover:translate-x-0.5" />
                                            </div>
                                            <p className="text-[11px] text-[#5e7180] mt-0.5 leading-snug">
                                                {tool.desc}
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 1. Weekly Publishing Rhythm Card */}
                    {consistency && (
                        <div className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-5 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <h2 className="buffer-heading text-lg font-semibold text-[#162633]">
                                        This week&apos;s publishing rhythm
                                    </h2>
                                    {consistency.streakWeeks > 0 && (
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e6f6ef] text-[#116b52]">
                                            <span className="size-1.5 rounded-full bg-[#116b52]" />
                                            {consistency.streakWeeks}-week run
                                        </span>
                                    )}
                                </div>

                                <div className="inline-flex items-center gap-1.5 text-xs">
                                    <span className="text-[#5e7180]">Weekly target:</span>
                                    <button
                                        type="button"
                                        disabled={savingGoal || consistency.weeklyGoal <= 1}
                                        onClick={() => void handleAdjustGoal(-1)}
                                        className="size-6 rounded-lg border border-[#dce6ee] bg-[#f3f7fa] hover:bg-[#e9f0f5] flex items-center justify-center text-[#162633] disabled:opacity-40"
                                        aria-label="Decrease weekly target"
                                    >
                                        <MinusIcon className="size-3" />
                                    </button>
                                    <span className="font-semibold tabular-nums w-5 text-center text-[#162633]">
                                        {consistency.weeklyGoal}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={savingGoal || consistency.weeklyGoal >= 21}
                                        onClick={() => void handleAdjustGoal(1)}
                                        className="size-6 rounded-lg border border-[#dce6ee] bg-[#f3f7fa] hover:bg-[#e9f0f5] flex items-center justify-center text-[#162633] disabled:opacity-40"
                                        aria-label="Increase weekly target"
                                    >
                                        <PlusIcon className="size-3" />
                                    </button>
                                </div>
                            </div>

                            {/* Slim Progress Rail */}
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-[#3d4e5c]">
                                        <strong className="font-semibold text-[#162633] tabular-nums">
                                            {consistency.postsThisWeek}
                                        </strong>{" "}
                                        of {consistency.weeklyGoal} posts queued or sent
                                    </span>
                                    <span className="text-[#5e7180] tabular-nums">{goalPct}%</span>
                                </div>
                                <div className="h-1.5 bg-[#e9f0f5] rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[#162633] rounded-full transition-all duration-300"
                                        style={{ width: `${goalPct}%` }}
                                    />
                                </div>
                            </div>

                            {/* Interactive 7-Day Schedule Strip */}
                            <div className="grid grid-cols-7 gap-2">
                                {consistency.days.map((d) => (
                                    <button
                                        key={d.dateKey}
                                        type="button"
                                        onClick={() => navigate(d.hasPost ? "/dashboard/posts" : "/dashboard/create")}
                                        className={`group rounded-xl border p-2.5 text-left flex flex-col justify-between gap-2.5 transition-all ${
                                            d.hasPost
                                                ? "bg-[#f3f7fa] border-[#cddde9] hover:border-[#8ce0ff]"
                                                : d.isToday
                                                  ? "bg-white border-[#162633]/40 hover:border-[#162633]"
                                                  : "bg-white border-[#e6eef4] hover:border-[#b9cfdf]"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full">
                                            <span
                                                className={`text-[11px] font-semibold ${
                                                    d.isToday ? "text-[#162633]" : "text-[#5e7180]"
                                                }`}
                                            >
                                                {d.label}
                                            </span>
                                            {d.hasPost ? (
                                                <span className="size-4 rounded-full bg-[#162633] text-white flex items-center justify-center">
                                                    <CheckIcon className="size-2.5 stroke-[3]" />
                                                </span>
                                            ) : (
                                                <PlusIcon className="size-3 text-[#9ab0c0] group-hover:text-[#0f6896] transition-colors" />
                                            )}
                                        </div>
                                        <div className="text-[10px] font-medium text-[#5e7180] tabular-nums">
                                            {d.count > 0 ? `${d.count} post${d.count === 1 ? "" : "s"}` : "Open"}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 2. Next Up in Your Queue */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="buffer-heading text-lg font-semibold text-[#162633]">Next up in queue</h2>
                                <p className="text-xs text-[#5e7180]">Scheduled posts ready for automatic delivery</p>
                            </div>
                            <Link
                                to="/dashboard/posts"
                                className="text-xs font-semibold text-[#0f6896] hover:underline inline-flex items-center gap-1"
                            >
                                Open Publish <ArrowRightIcon className="size-3.5" />
                            </Link>
                        </div>

                        {data?.upcomingPosts && data.upcomingPosts.length > 0 ? (
                            <div className="space-y-3">
                                {data.upcomingPosts.map((post) => (
                                    <div
                                        key={post.id}
                                        className="rounded-xl border border-[#e3ecf2] bg-[#f6f9fb] p-4 flex flex-col sm:flex-row gap-4 items-start"
                                    >
                                        {post.mediaUrl && (
                                            <img
                                                src={post.mediaUrl}
                                                alt=""
                                                className="size-16 rounded-lg object-cover shrink-0 border border-[#dce6ee]"
                                            />
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm text-[#162633] leading-relaxed line-clamp-2">
                                                {post.content}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2 mt-2.5">
                                                {post.platforms.map((pl) => (
                                                    <PlatformBadge key={pl} platform={pl} size="xs" />
                                                ))}
                                                <span className="inline-flex items-center gap-1 text-xs text-[#5e7180] ml-auto">
                                                    <ClockIcon className="size-3.5" />
                                                    {new Date(post.scheduledFor).toLocaleString([], {
                                                        month: "short",
                                                        day: "numeric",
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={publishingId === post.id}
                                            onClick={() => void handlePublishNow(post.id)}
                                            className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full bg-white border border-[#d6e2ec] text-[#162633] hover:bg-[#162633] hover:text-white hover:border-[#162633] transition-colors disabled:opacity-50"
                                        >
                                            <SendIcon className="size-3" />
                                            {publishingId === post.id ? "Sending..." : "Publish now"}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-xl border border-dashed border-[#cddce8] bg-[#f7fafc] py-9 px-4 text-center">
                                <CalendarClockIcon className="size-6 text-[#5e7180] mx-auto mb-2.5" />
                                <p className="text-sm font-medium text-[#162633]">Nothing queued right now</p>
                                <p className="text-xs text-[#5e7180] mt-1">
                                    {paid
                                        ? "Draft a post or use Calendar Gap Autopilot to fill open days this week."
                                        : "Draft and schedule a post to build your weekly publishing rhythm."}
                                </p>
                                <Link
                                    to="/dashboard/create"
                                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#162633] hover:bg-[#20374a] text-white px-4 py-2 rounded-full transition-colors"
                                >
                                    <PlusIcon className="size-3.5" /> Create post
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* 3. Quick Idea Capture right on Home */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="inline-flex items-center gap-2">
                                <LightbulbIcon className="size-4 text-[#162633]" />
                                <h2 className="buffer-heading text-lg font-semibold text-[#162633]">Quick capture</h2>
                            </div>
                            <Link
                                to="/dashboard/ideas"
                                className="text-xs font-semibold text-[#0f6896] hover:underline inline-flex items-center gap-1"
                            >
                                Ideas Board ({ideas.length}) <ArrowRightIcon className="size-3.5" />
                            </Link>
                        </div>

                        <form onSubmit={handleQuickIdea} className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                value={quickIdea}
                                onChange={(e) => setQuickIdea(e.target.value)}
                                placeholder="Jot down a post hook, launch note, or idea before it slips away..."
                                className="flex-1 rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 text-sm text-[#162633] placeholder:text-[#8ea1b0] focus:outline-[#0f6896]"
                            />
                            <button
                                type="submit"
                                disabled={savingIdea || !quickIdea.trim()}
                                className="inline-flex items-center justify-center gap-1.5 bg-[#162633] hover:bg-[#20374a] text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-colors disabled:opacity-45 shrink-0"
                            >
                                {savingIdea ? "Saving..." : "Save idea"}
                            </button>
                        </form>

                        {ideas.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                {ideas.slice(0, 2).map((idea) => (
                                    <div
                                        key={idea.id}
                                        className="rounded-xl border border-[#e3ecf2] bg-[#f6f9fb] p-3.5 flex flex-col justify-between gap-2.5"
                                    >
                                        <div>
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5e7180]">
                                                {idea.tag}
                                            </span>
                                            <div className="text-sm font-medium text-[#162633] line-clamp-2 mt-0.5">
                                                {idea.title}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                navigate("/dashboard/create", {
                                                    state: { content: idea.body || idea.title, mediaUrl: idea.mediaUrl },
                                                })
                                            }
                                            className="self-start text-xs font-semibold text-[#0f6896] hover:underline inline-flex items-center gap-1"
                                        >
                                            Open in Compose <ArrowRightIcon className="size-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT RAIL (4 cols): Unified Workspace Pulse + Channel Health + Activity */}
                <div className="lg:col-span-4 space-y-6">
                    {/* Unified Architectural Snapshot (replaces 4 generic KPI boxes) */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] overflow-hidden">
                        <div className="px-5 py-4 border-b border-[#e9f0f5] flex items-center justify-between">
                            <span className="text-xs font-semibold uppercase tracking-wider text-[#5e7180]">
                                Workspace snapshot
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0f6896]">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                {planLimits.shortLabel}
                            </span>
                        </div>

                        <div className="grid grid-cols-2 divide-x divide-y divide-[#edf2f7]">
                            {[
                                {
                                    label: "Queued",
                                    value: String(stats?.scheduled ?? 0),
                                    sub: planLimits.maxScheduledPostsPerMonth
                                        ? `of ${planLimits.maxScheduledPostsPerMonth}/mo`
                                        : null,
                                    to: "/dashboard/posts",
                                },
                                {
                                    label: "Published",
                                    value: String(stats?.published ?? 0),
                                    sub: null,
                                    to: "/dashboard/posts?status=published",
                                },
                                {
                                    label: "Ideas",
                                    value: String(stats?.totalIdeas ?? ideas.length),
                                    sub: null,
                                    to: "/dashboard/ideas",
                                },
                                {
                                    label: "Auto-Rules",
                                    value: String(stats?.activeRules ?? 0),
                                    sub: planLimits.maxAutoEngageRules
                                        ? `of ${planLimits.maxAutoEngageRules} max`
                                        : null,
                                    to: "/dashboard/ai-studio",
                                },
                            ].map((m) => (
                                <Link
                                    key={m.label}
                                    to={m.to}
                                    className="p-4 hover:bg-[#f6f9fb] transition-colors block"
                                >
                                    <div className="text-xs text-[#5e7180]">{m.label}</div>
                                    <div className="flex items-baseline gap-1.5 mt-1">
                                        <span className="text-2xl font-bold text-[#162633] tabular-nums">{m.value}</span>
                                        {m.sub && <span className="text-[11px] text-[#7c92a2]">{m.sub}</span>}
                                    </div>
                                </Link>
                            ))}
                        </div>

                        {/* Connected Channels Mini Health List */}
                        <div className="p-5 border-t border-[#e9f0f5] space-y-3">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#162633]">
                                    Connected channels{" "}
                                    {planLimits.maxChannels && (
                                        <span className="font-normal text-[#7c92a2] tabular-nums">
                                            ({accounts.length}/{planLimits.maxChannels})
                                        </span>
                                    )}
                                </span>
                                <Link to="/dashboard/accounts" className="text-[#0f6896] font-medium hover:underline">
                                    Manage
                                </Link>
                            </div>
                            {accounts.length > 0 ? (
                                <div className="space-y-2">
                                    {accounts.slice(0, 4).map((acc) => (
                                        <div key={acc.id} className="flex items-center justify-between gap-2 text-xs">
                                            <span className="inline-flex items-center gap-2 min-w-0">
                                                <span className="size-6 rounded-lg bg-[#f3f7fa] border border-[#e2ebf1] flex items-center justify-center shrink-0">
                                                    <ChannelGlyph platform={acc.platform} />
                                                </span>
                                                <span className="font-medium text-[#162633] truncate">{acc.handle}</span>
                                            </span>
                                            <span
                                                className={`text-[11px] font-medium shrink-0 ${
                                                    acc.status === "connected" ? "text-[#116b52]" : "text-[#5e7180]"
                                                }`}
                                            >
                                                {acc.status === "connected" ? "Live" : "Paused"}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <Link
                                    to="/dashboard/accounts"
                                    className="block text-center text-xs font-medium text-[#0f6896] py-2 rounded-xl border border-dashed border-[#c8dce9] hover:bg-[#f3f7fa]"
                                >
                                    + Connect your first channel
                                </Link>
                            )}
                        </div>

                        {!paid && (
                            <div className="px-5 py-3.5 bg-[#f3f7fa] border-t border-[#e2ebf1] flex items-center justify-between gap-2">
                                <span className="text-[11px] text-[#5e7180]">
                                    Pro tools locked on Starter Free
                                </span>
                                <Link
                                    to="/dashboard/settings#billing"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f6896] hover:text-[#162633] whitespace-nowrap"
                                >
                                    <span>Upgrade</span>
                                    <ArrowUpRightIcon className="size-3" />
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Recent Activity Timeline */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-[#162633]">Recent activity</h2>
                            <Link
                                to="/dashboard/activity"
                                className="text-xs font-medium text-[#0f6896] hover:underline"
                            >
                                Full log
                            </Link>
                        </div>

                        {activities.length > 0 ? (
                            <div className="space-y-3.5">
                                {activities.map((item) => (
                                    <div key={item.id} className="flex items-start gap-2.5">
                                        <span
                                            className={`mt-1.5 size-1.5 rounded-full shrink-0 ${
                                                item.actionType === "POST_PUBLISHED"
                                                    ? "bg-emerald-500"
                                                    : item.actionType === "POST_FAILED"
                                                      ? "bg-rose-500"
                                                      : "bg-[#162633]/40"
                                            }`}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs text-[#2c3f4e] leading-snug">{item.description}</p>
                                            <p className="text-[11px] text-[#7c92a2] mt-0.5">{timeAgo(item.createdAt)}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-[#5e7180] py-6 text-center">No activity recorded yet.</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
