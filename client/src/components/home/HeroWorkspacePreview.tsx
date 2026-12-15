import { useState } from "react";
import {
    CalendarClockIcon,
    CheckIcon,
    ClockIcon,
    LayoutDashboardIcon,
    LockIcon,
    PlusIcon,
    SendIcon,
    Share2Icon,
    SparklesIcon,
} from "lucide-react";
import { SiInstagram, SiX } from "@icons-pack/react-simple-icons";

function MiniLinkedInIcon({ className = "size-3" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

const WEEKLY_BARS = [
    { day: "Mon", pct: 46, count: 5 },
    { day: "Tue", pct: 68, count: 8 },
    { day: "Wed", pct: 56, count: 6 },
    { day: "Thu", pct: 92, count: 11 },
    { day: "Fri", pct: 74, count: 9 },
    { day: "Sat", pct: 42, count: 4 },
    { day: "Sun", pct: 62, count: 7 },
];

export default function HeroWorkspacePreview() {
    const [activeTab, setActiveTab] = useState<"overview" | "queue" | "ai">("overview");
    const [publishedDemo, setPublishedDemo] = useState(false);

    return (
        <div className="relative max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 mt-2 sm:mt-4 pb-16 sm:pb-20 lg:pb-24">
            {/* Clean elevated window frame */}
            <div className="rounded-3xl bg-[#fbfdfe] p-2 sm:p-2.5 shadow-[0_24px_70px_-18px_rgba(22,38,51,0.13),0_0_0_1px_rgba(22,38,51,0.06)]">
                <div className="rounded-2xl overflow-hidden border border-[#e2ebf1] bg-[#f6f9fb]">
                    {/* Monochrome Browser Chrome */}
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#fbfdfe] border-b border-[#e9f0f5]">
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="size-2.5 rounded-full bg-[#d5e0e8]" />
                            <span className="size-2.5 rounded-full bg-[#d5e0e8]" />
                            <span className="size-2.5 rounded-full bg-[#d5e0e8]" />
                        </div>

                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f3f7fa] border border-[#e2ebf1] text-[11px] text-[#5e7180] max-w-[230px] sm:max-w-xs w-full justify-center truncate">
                            <LockIcon className="size-2.5 text-[#5e7180] shrink-0" />
                            <span className="truncate">app.postrelay.io/dashboard</span>
                        </div>

                        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5e7180] shrink-0">
                            <span className="size-1.5 rounded-full bg-[#0f6896]" />
                            Synced
                        </span>
                    </div>

                    {/* App Body */}
                    <div className="grid grid-cols-1 md:grid-cols-12">
                        {/* Minimal Left Sidebar */}
                        <aside className="hidden md:flex md:col-span-3 bg-[#fbfdfe] border-r border-[#e9f0f5] p-4 flex-col justify-between gap-6">
                            <div className="space-y-4">
                                <div className="flex items-center gap-2 px-1">
                                    <img src="/logo.png?v=3" alt="PostRelay" className="size-5.5 object-contain" />
                                    <span className="font-heading text-sm font-semibold text-[#162633]">PostRelay</span>
                                </div>

                                <div className="space-y-1">
                                    {[
                                        { id: "overview" as const, label: "Overview", icon: LayoutDashboardIcon },
                                        { id: "queue" as const, label: "Relay Queue", icon: CalendarClockIcon },
                                        { id: "ai" as const, label: "AI Studio", icon: SparklesIcon },
                                    ].map((tab) => {
                                        const isActive = activeTab === tab.id;
                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setActiveTab(tab.id)}
                                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                                    isActive
                                                        ? "bg-[#edf6fb] text-[#0f6896]"
                                                        : "text-[#5e7180] hover:bg-[#f3f7fa] hover:text-[#162633]"
                                                }`}
                                            >
                                                <tab.icon className="size-3.5 shrink-0" />
                                                <span>{tab.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Monochrome Connected Channels */}
                            <div className="space-y-2 pt-4 border-t border-[#e9f0f5]">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8092a0] px-1">
                                    Channels
                                </div>
                                {[
                                    { handle: "@postrelay_hq", icon: <SiX className="size-2.5 text-[#3d4e5c]" /> },
                                    { handle: "PostRelay", icon: <MiniLinkedInIcon className="size-2.5 text-[#3d4e5c]" /> },
                                    { handle: "postrelay_ig", icon: <SiInstagram className="size-2.5 text-[#3d4e5c]" /> },
                                ].map((ch) => (
                                    <div key={ch.handle} className="flex items-center gap-2 px-1 py-0.5 text-[11px] text-[#3d4e5c]">
                                        <span className="size-5 rounded-md bg-[#f3f7fa] border border-[#e2ebf1] flex items-center justify-center shrink-0">
                                            {ch.icon}
                                        </span>
                                        <span className="truncate flex-1">{ch.handle}</span>
                                        <span className="size-1.5 rounded-full bg-[#0f6896]/60 shrink-0" />
                                    </div>
                                ))}
                            </div>
                        </aside>

                        {/* Main Workspace Canvas */}
                        <div className="md:col-span-9 p-4 sm:p-6 space-y-5 text-left">
                            {/* Header */}
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="font-heading text-base sm:text-lg font-semibold text-[#162633]">
                                        {activeTab === "overview"
                                            ? "Workspace Overview"
                                            : activeTab === "queue"
                                              ? "Upcoming Relay Queue"
                                              : "AI Caption Studio"}
                                    </h2>
                                    <p className="text-xs text-[#5e7180]">
                                        4 channels connected · Next post scheduled for 9:00 AM
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <div className="flex md:hidden items-center bg-[#fbfdfe] border border-[#e2ebf1] rounded-full p-0.5 text-[11px]">
                                        {(["overview", "queue", "ai"] as const).map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setActiveTab(t)}
                                                className={`px-2.5 py-1 rounded-full capitalize font-medium ${
                                                    activeTab === t ? "bg-[#8ce0ff] text-[#162633]" : "text-[#5e7180]"
                                                }`}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                    <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium px-3.5 py-1.5 rounded-full bg-[#8ce0ff] text-[#162633]">
                                        <PlusIcon className="size-3.5" /> New Post
                                    </span>
                                </div>
                            </div>

                            {/* Clean Monochrome KPI Strip */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                {[
                                    { val: publishedDemo ? "11" : "12", label: "Scheduled", meta: "+4 this week", icon: CalendarClockIcon },
                                    { val: publishedDemo ? "49" : "48", label: "Published", meta: "+28% reach", icon: CheckIcon },
                                    { val: "4", label: "Accounts", meta: "All synced", icon: Share2Icon },
                                    { val: "3", label: "AI Rules", meta: "22 replies", icon: SparklesIcon },
                                ].map((s) => (
                                    <div
                                        key={s.label}
                                        className="rounded-xl p-3.5 bg-[#fbfdfe] border border-[#e2ebf1] space-y-2"
                                    >
                                        <div className="flex items-center justify-between text-[#5e7180]">
                                            <span className="text-[11px] font-medium">{s.label}</span>
                                            <s.icon className="size-3.5 opacity-70" />
                                        </div>
                                        <div className="flex items-baseline justify-between gap-2">
                                            <span className="text-2xl font-semibold text-[#162633] tabular-nums leading-none">
                                                {s.val}
                                            </span>
                                            <span className="text-[11px] text-[#5e7180] whitespace-nowrap">{s.meta}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Lower Content */}
                            {activeTab === "ai" ? (
                                <div className="rounded-xl bg-[#fbfdfe] border border-[#e2ebf1] p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162633]">
                                            <SparklesIcon className="size-3.5 text-[#0f6896]" /> Instant AI Draft
                                        </span>
                                        <span className="text-[11px] text-[#5e7180]">Friendly tone</span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-[#3d4e5c] leading-relaxed bg-[#f6f9fb] rounded-xl p-3.5 border border-[#e9f0f5]">
                                        &ldquo;Consistency beats intensity every single week. Batch your best ideas once on Monday, schedule them across X, LinkedIn, and Instagram, and let PostRelay handle the timing.&rdquo;
                                    </p>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap gap-1.5 text-[11px] text-[#5e7180]">
                                            <span>#PostRelay</span>
                                            <span>#CreatorFlow</span>
                                            <span>#SocialGrowth</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("queue")}
                                            className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] transition-colors"
                                        >
                                            Add to Queue →
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                    {/* Upcoming Queue */}
                                    <div className="lg:col-span-7 rounded-xl bg-[#fbfdfe] border border-[#e2ebf1] p-4 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-[#162633]">Next Up to Relay</span>
                                            <span className="text-[11px] text-[#5e7180]">Auto-publish on</span>
                                        </div>

                                        <div className="space-y-2.5">
                                            <div className="rounded-xl bg-[#f6f9fb] border border-[#e9f0f5] p-2.5 flex items-center gap-3">
                                                <img
                                                    src="/samples/img-4.jpg"
                                                    alt=""
                                                    className="size-11 rounded-lg object-cover shrink-0 border border-[#e2ebf1]"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-medium text-[#162633] truncate">
                                                        Announcing our AI Content Studio launch!
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-[#5e7180]">
                                                        <span className="inline-flex items-center gap-1">
                                                            <ClockIcon className="size-2.5" />
                                                            {publishedDemo ? "Just published" : "Tomorrow · 9:00 AM"}
                                                        </span>
                                                        <span>· LinkedIn &amp; X</span>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setPublishedDemo((v) => !v)}
                                                    className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-3 py-1.5 rounded-full transition-colors ${
                                                        publishedDemo
                                                            ? "bg-[#edf6fb] text-[#0f6896] border border-[#cde6f5]"
                                                            : "bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633]"
                                                    }`}
                                                >
                                                    {publishedDemo ? (
                                                        <>
                                                            <CheckIcon className="size-3" /> Published
                                                        </>
                                                    ) : (
                                                        <>
                                                            <SendIcon className="size-2.5" /> Publish
                                                        </>
                                                    )}
                                                </button>
                                            </div>

                                            <div className="rounded-xl bg-[#f6f9fb] border border-[#e9f0f5] p-2.5 flex items-center gap-3">
                                                <img
                                                    src="/samples/img-2.jpg"
                                                    alt=""
                                                    className="size-11 rounded-lg object-cover shrink-0 border border-[#e2ebf1]"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-medium text-[#162633] truncate">
                                                        Behind the scenes of our Q4 roadmap
                                                    </p>
                                                    <div className="flex items-center gap-2 mt-1 text-[10px] text-[#5e7180]">
                                                        <span className="inline-flex items-center gap-1">
                                                            <ClockIcon className="size-2.5" /> Fri · 2:00 PM
                                                        </span>
                                                        <span>· Instagram</span>
                                                    </div>
                                                </div>
                                                <span className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-[#e2ebf1] text-[#5e7180]">
                                                    Scheduled
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Monochrome + Single Accent Weekly Chart */}
                                    <div className="lg:col-span-5 rounded-xl bg-[#fbfdfe] border border-[#e2ebf1] p-4 flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-[#162633]">Weekly Pulse</span>
                                            <span className="text-[11px] font-medium text-[#0f6896]">+28%</span>
                                        </div>

                                        <div className="grid grid-cols-7 gap-1.5 items-end h-20 pt-2">
                                            {WEEKLY_BARS.map((b) => (
                                                <div key={b.day} className="flex flex-col items-center gap-1 h-full justify-end">
                                                    <div
                                                        className={`w-full rounded-t-md transition-all ${
                                                            b.day === "Thu" ? "bg-[#0f6896]" : "bg-[#dce8f0]"
                                                        }`}
                                                        style={{ height: `${b.pct}%` }}
                                                        title={`${b.count} posts`}
                                                    />
                                                    <span className="text-[9px] text-[#5e7180]">{b.day.charAt(0)}</span>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="pt-2 border-t border-[#e9f0f5] flex items-center justify-between text-[11px] text-[#5e7180]">
                                            <span className="truncate">AI replied to 3 comments</span>
                                            <span className="shrink-0 text-[#3d4e5c]">15m ago</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
