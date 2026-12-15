import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ActivityIcon,
    ArrowUpRightIcon,
    BarChart3Icon,
    CalendarDaysIcon,
    LayersIcon,
    LayoutDashboardIcon,
    LightbulbIcon,
    LogOutIcon,
    MenuIcon,
    PenSquareIcon,
    PlusIcon,
    SettingsIcon,
    Share2Icon,
    SparklesIcon,
    XIcon,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiX } from "@icons-pack/react-simple-icons";
import { useAuth } from "@/context/AuthContext";
import { getPlanLimits } from "@/config/plans";
import { api, type ConsistencyStats, type PlatformId, type SocialAccount } from "@/services/api";

function MiniLinkedIn({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

function ChannelIcon({ platform, className = "size-3.5" }: { platform: PlatformId; className?: string }) {
    if (platform === "twitter") return <SiX className={className} />;
    if (platform === "instagram") return <SiInstagram className={className} />;
    if (platform === "facebook") return <SiFacebook className={className} />;
    return <MiniLinkedIn className={className} />;
}

const TOP_SPACES = [
    { to: "/dashboard", label: "Home", end: true },
    { to: "/dashboard/ideas", label: "Create", end: false },
    { to: "/dashboard/posts", label: "Publish", end: false },
    { to: "/dashboard/analytics", label: "Analytics", end: false },
    { to: "/dashboard/ai-studio", label: "Engage", end: false },
];

const SIDEBAR_NAV = [
    { to: "/dashboard", label: "Home", icon: LayoutDashboardIcon, end: true },
    { to: "/dashboard/ideas", label: "Ideas Board", icon: LightbulbIcon, end: false },
    { to: "/dashboard/create", label: "Compose", icon: PenSquareIcon, end: false },
    { to: "/dashboard/posts", label: "Publish Queue", icon: CalendarDaysIcon, end: false },
    { to: "/dashboard/analytics", label: "Analytics", icon: BarChart3Icon, end: false },
    { to: "/dashboard/ai-studio", label: "AI & Auto-Engage", icon: SparklesIcon, end: false },
    { to: "/dashboard/activity", label: "Activity", icon: ActivityIcon, end: false },
    { to: "/dashboard/settings", label: "Settings", icon: SettingsIcon, end: false },
];

export default function DashboardLayout() {
    const { user, loading, logout } = useAuth();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [channelCounts, setChannelCounts] = useState<Record<string, number>>({});
    const [totalScheduled, setTotalScheduled] = useState(0);
    const [consistency, setConsistency] = useState<ConsistencyStats | null>(null);

    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const activeChannel = location.pathname === "/dashboard/posts" ? searchParams.get("channel") || "all" : "";

    useEffect(() => {
        if (!user) return;
        let active = true;
        const refreshSidebar = () => {
            Promise.all([api.getAccounts(), api.getDashboardStats()])
                .then(([accRes, statsRes]) => {
                    if (!active) return;
                    setAccounts(accRes.accounts.filter((a) => a.status === "connected"));
                    setChannelCounts(statsRes.channelCounts || {});
                    setTotalScheduled(statsRes.stats.scheduled || 0);
                    setConsistency(statsRes.consistency || null);
                })
                .catch(() => {});
        };
        refreshSidebar();
        window.addEventListener("postrelay:workspace-refresh", refreshSidebar);
        return () => {
            active = false;
            window.removeEventListener("postrelay:workspace-refresh", refreshSidebar);
        };
    }, [user, location.pathname]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f3f7fa]">
                <div className="flex flex-col items-center gap-3">
                    <div className="size-8 border-2 border-[#0f6896] border-t-transparent rounded-full animate-spin" />
                    <p className="text-sm text-[#5e7180]">Loading your PostRelay workspace...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    const creditPct = Math.min(100, Math.round((user.ai_credits_used / Math.max(1, user.ai_credits_limit)) * 100));

    const handleLogout = () => {
        logout();
        toast("Signed out of your workspace.");
        navigate("/");
    };

    const selectChannel = (platform: string) => {
        setMobileOpen(false);
        const params = new URLSearchParams(location.pathname === "/dashboard/posts" ? searchParams : undefined);
        if (platform === "all") {
            params.delete("channel");
        } else {
            params.set("channel", platform);
        }
        const qs = params.toString();
        navigate(`/dashboard/posts${qs ? `?${qs}` : ""}`);
    };

    const sidebarContent = (
        <div className="flex flex-col h-full bg-[#fbfdfe]">
            {/* Mobile Drawer Logo Header */}
            <div className="h-17 px-4 flex lg:hidden items-center justify-between border-b border-[#e9f0f5]">
                <Link to="/" className="flex items-center">
                    <img src="/logo-full.png?v=4" alt="PostRelay" className="h-13 w-auto object-contain" />
                </Link>
                <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="p-1.5 rounded-lg text-[#5e7180] hover:bg-[#f3f7fa]"
                    aria-label="Close navigation"
                >
                    <XIcon className="size-5" />
                </button>
            </div>

            <div className="p-3 flex-1 min-h-0 overflow-y-auto space-y-5">
                {/* Buffer-style Context-Aware Channels Section */}
                <div>
                    <div className="flex items-center justify-between px-2.5 mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5e7180]">
                            Channels
                        </span>
                        <Link
                            to="/dashboard/accounts"
                            onClick={() => setMobileOpen(false)}
                            className="text-[11px] font-medium text-[#0f6896] hover:underline"
                        >
                            Manage
                        </Link>
                    </div>

                    <div className="space-y-0.5">
                        <button
                            type="button"
                            onClick={() => selectChannel("all")}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                activeChannel === "all"
                                    ? "bg-[#edf6fb] text-[#0f6896]"
                                    : "text-[#3d4e5c] hover:bg-[#f3f7fa] hover:text-[#162633]"
                            }`}
                        >
                            <span className="inline-flex items-center gap-2.5 truncate">
                                <span className="size-6 rounded-lg bg-[#f3f7fa] border border-[#dce6ee] flex items-center justify-center shrink-0">
                                    <LayersIcon className="size-3.5 text-[#0f6896]" />
                                </span>
                                <span>All Channels</span>
                            </span>
                            <span className="text-[11px] tabular-nums text-[#5e7180] bg-white border border-[#e2ebf1] px-1.5 py-0.5 rounded-md">
                                {totalScheduled}
                            </span>
                        </button>

                        {accounts.map((acc) => {
                            const isSelected = activeChannel === acc.platform;
                            const count = channelCounts[acc.platform] ?? 0;
                            return (
                                <button
                                    key={acc.id}
                                    type="button"
                                    onClick={() => selectChannel(acc.platform)}
                                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                        isSelected
                                            ? "bg-[#edf6fb] text-[#0f6896]"
                                            : "text-[#3d4e5c] hover:bg-[#f3f7fa] hover:text-[#162633]"
                                    }`}
                                >
                                    <span className="inline-flex items-center gap-2.5 min-w-0">
                                        <span className="size-6 rounded-lg bg-white border border-[#dce6ee] flex items-center justify-center shrink-0 text-[#162633]">
                                            <ChannelIcon platform={acc.platform} className="size-3" />
                                        </span>
                                        <span className="truncate">{acc.handle}</span>
                                    </span>
                                    <span className="text-[11px] tabular-nums text-[#5e7180]">{count}</span>
                                </button>
                            );
                        })}

                        <Link
                            to="/dashboard/accounts"
                            onClick={() => setMobileOpen(false)}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#5e7180] hover:text-[#0f6896] hover:bg-[#f3f7fa] transition-colors"
                        >
                            <span className="size-6 rounded-lg border border-dashed border-[#c2d4e2] flex items-center justify-center shrink-0">
                                <PlusIcon className="size-3" />
                            </span>
                            <span>Connect channel</span>
                        </Link>
                    </div>
                </div>

                {/* Workspace Navigation */}
                <div className="pt-3 border-t border-[#e9f0f5]">
                    <div className="px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#5e7180]">
                        Workspace
                    </div>
                    <div className="space-y-0.5">
                        {SIDEBAR_NAV.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                onClick={() => setMobileOpen(false)}
                                className={({ isActive }) =>
                                    `flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                        isActive
                                            ? "bg-[#edf6fb] text-[#0f6896]"
                                            : "text-[#3d4e5c] hover:bg-[#f3f7fa] hover:text-[#162633]"
                                    }`
                                }
                            >
                                <item.icon className="size-4 shrink-0" />
                                <span>{item.label}</span>
                            </NavLink>
                        ))}
                        <NavLink
                            to="/dashboard/accounts"
                            onClick={() => setMobileOpen(false)}
                            className={({ isActive }) =>
                                `flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                                    isActive
                                        ? "bg-[#edf6fb] text-[#0f6896]"
                                        : "text-[#3d4e5c] hover:bg-[#f3f7fa] hover:text-[#162633]"
                                }`
                            }
                        >
                            <Share2Icon className="size-4 shrink-0" />
                            <span>Social Accounts</span>
                        </NavLink>
                    </div>
                </div>
            </div>

            {/* Bottom Credits + User Profile */}
            <div className="p-3.5 border-t border-[#e9f0f5] space-y-3">
                <div className="rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-3 space-y-2.5">
                    <div>
                        <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="font-semibold text-[#162633]">AI Credits</span>
                            <span className="text-[#5e7180] tabular-nums">
                                {user.ai_credits_used} / {user.ai_credits_limit}
                            </span>
                        </div>
                        <div className="h-1.5 bg-[#dce6ee] rounded-full overflow-hidden">
                            <div
                                className="h-full bg-[#0f6896] rounded-full transition-all"
                                style={{ width: `${creditPct}%` }}
                            />
                        </div>
                        <div className="flex items-center justify-between mt-2">
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#0f6896]">
                                {getPlanLimits(user.plan).shortLabel} plan
                            </span>
                            <Link
                                to="/dashboard/settings#billing"
                                onClick={() => setMobileOpen(false)}
                                className="text-[11px] text-[#5e7180] hover:text-[#162633] underline"
                            >
                                Manage
                            </Link>
                        </div>
                    </div>

                    {user.plan !== "agency" && (
                        <Link
                            to="/dashboard/settings#billing"
                            onClick={() => setMobileOpen(false)}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold transition-colors"
                        >
                            <span>{user.plan === "starter" ? "Upgrade" : "Upgrade to Studio"}</span>
                            <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                        </Link>
                    )}
                </div>

                <div className="flex items-center gap-2.5 px-1">
                    {user.photo_url ? (
                        <img
                            src={user.photo_url}
                            alt={user.name}
                            className="size-8 rounded-full object-cover ring-1 ring-[#d9e4ec] shrink-0"
                        />
                    ) : (
                        <div className="size-8 rounded-full bg-[#8ce0ff] text-[#162633] flex items-center justify-center text-xs font-bold shrink-0">
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#162633] truncate">{user.name}</div>
                        <div className="text-[11px] text-[#5e7180] truncate">{user.email}</div>
                    </div>
                    <button
                        type="button"
                        onClick={handleLogout}
                        title="Sign out"
                        className="p-1.5 rounded-lg text-[#5e7180] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                        <LogOutIcon className="size-4" />
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#f3f7fa] flex flex-col overflow-x-clip">
            {/* Buffer-Style Top Global Space Navigation Bar */}
            <header className="sticky top-0 z-30 h-17 sm:h-18 bg-[#fbfdfe]/95 backdrop-blur-md border-b border-[#dce6ee] px-4 sm:px-6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-6 min-w-0">
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="lg:hidden p-2 -ml-1 rounded-xl text-[#162633] hover:bg-[#f3f7fa] shrink-0"
                            aria-label="Open navigation"
                        >
                            <MenuIcon className="size-5" />
                        </button>
                        <Link to="/" className="flex items-center shrink-0">
                            <img src="/logo-full.png?v=4" alt="PostRelay" className="h-13 sm:h-14 w-auto object-contain" />
                        </Link>
                    </div>

                    {/* Top-Level Buffer Space Tabs (Desktop) */}
                    <nav className="hidden lg:flex items-center gap-1" aria-label="Workspace spaces">
                        {TOP_SPACES.map((space) => (
                            <NavLink
                                key={space.to}
                                to={space.to}
                                end={space.end}
                                className={({ isActive }) =>
                                    `px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                                        isActive
                                            ? "bg-[#edf6fb] text-[#0f6896]"
                                            : "text-[#3d4e5c] hover:text-[#162633] hover:bg-[#f3f7fa]"
                                    }`
                                }
                            >
                                {space.label}
                            </NavLink>
                        ))}
                    </nav>
                </div>

                {/* Right: Quiet Weekly Cadence Pill + Quick Compose CTA */}
                <div className="flex items-center gap-2.5 shrink-0">
                    {consistency && (
                        <Link
                            to="/dashboard"
                            title="Weekly posting cadence"
                            className="hidden sm:inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-[#f3f7fa] border border-[#dce6ee] text-[#3d4e5c] hover:border-[#b7d0e2] hover:text-[#162633] transition-colors"
                        >
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            <span>
                                <strong className="font-semibold text-[#162633] tabular-nums">
                                    {consistency.postsThisWeek}/{consistency.weeklyGoal}
                                </strong>{" "}
                                this week
                            </span>
                        </Link>
                    )}

                    <Link
                        to="/dashboard/create"
                        className="inline-flex items-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2 rounded-full transition-colors whitespace-nowrap shrink-0"
                    >
                        <PlusIcon className="size-4" />
                        <span>New Post</span>
                    </Link>
                </div>
            </header>

            {/* Body: Left Channels Sidebar + Main Workspace Canvas */}
            <div className="flex-1 flex items-start min-w-0">
                <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-[#fbfdfe] border-r border-[#dce6ee] sticky top-17 sm:top-18 h-[calc(100dvh-4.25rem)] sm:h-[calc(100dvh-4.5rem)]">
                    {sidebarContent}
                </aside>

                {mobileOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden flex">
                        <div
                            className="fixed inset-0 bg-[#162633]/40 backdrop-blur-xs"
                            onClick={() => setMobileOpen(false)}
                        />
                        <div className="relative w-72 max-w-[85vw] bg-[#fbfdfe] h-full shadow-xl">
                            {sidebarContent}
                        </div>
                    </div>
                )}

                <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
                    <div key={location.pathname} className="page-enter">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
