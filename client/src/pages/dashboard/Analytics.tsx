import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import {
    ArrowUpRightIcon,
    CheckCircle2Icon,
    ClockIcon,
    RefreshCwIcon,
    ServerIcon,
    TrendingUpIcon,
} from "lucide-react";
import { api, type AnalyticsResponse } from "@/services/api";

function formatNumber(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
}

export default function Analytics() {
    const [data, setData] = useState<AnalyticsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [chartMetric, setChartMetric] = useState<"reach" | "volume">("reach");

    const load = () => {
        setLoading(true);
        api.getAnalytics()
            .then(setData)
            .catch(() => {})
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        let active = true;
        api.getAnalytics()
            .then((res) => {
                if (active) setData(res);
            })
            .catch(() => {})
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    if (loading && !data) {
        return (
            <div className="py-20 text-center text-sm text-[#5e7180]">
                Loading workspace analytics...
            </div>
        );
    }

    const summary = data?.summary;
    const queue = data?.queueReliability;
    const mix = data?.contentMix;
    const velocity = data?.velocity14d ?? [];
    const channels = data?.channelBreakdown ?? [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#0f6896]">
                        Performance & Delivery
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#162633] tracking-tight mt-0.5">
                        Analytics
                    </h1>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Publishing cadence, channel distribution, queue health, and automation time saved.
                    </p>
                </div>
                <div className="flex items-center gap-2.5 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={load}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-full bg-white border border-[#dce6ee] text-[#3d4e5c] hover:text-[#162633] hover:border-[#b7d0e2] transition-colors"
                    >
                        <RefreshCwIcon className="size-3.5" />
                        Refresh
                    </button>
                    <Link
                        to="/dashboard/create"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white transition-colors"
                    >
                        Compose post
                        <ArrowUpRightIcon className="size-3.5" />
                    </Link>
                </div>
            </div>

            {/* Quiet Metric Strip (Single Unified Panel, No Heavy Clutter) */}
            <div className="bg-white border border-[#dce6ee] rounded-2xl p-5 grid grid-cols-2 lg:grid-cols-4 gap-5 divide-y lg:divide-y-0 lg:divide-x divide-[#e9f0f5]">
                <div className="pt-1 lg:pt-0">
                    <div className="text-xs font-medium text-[#5e7180]">Estimated Reach (14d)</div>
                    <div className="text-2xl font-bold text-[#162633] tabular-nums mt-1">
                        {formatNumber(summary?.totalReach ?? 0)}
                    </div>
                    <div className="text-[11px] text-[#0f6896] font-medium mt-1">
                        Across {summary?.totalPublished ?? 0} published posts
                    </div>
                </div>

                <div className="pt-3 lg:pt-0 lg:pl-5">
                    <div className="text-xs font-medium text-[#5e7180]">Delivery Success Rate</div>
                    <div className="text-2xl font-bold text-[#162633] tabular-nums mt-1">
                        {summary?.deliverySuccessRate ?? 100}%
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium mt-1 inline-flex items-center gap-1">
                        <CheckCircle2Icon className="size-3" />
                        {queue?.deadLetter === 0 ? "0 failed deliveries" : `${queue?.deadLetter} failed deliveries`}
                    </div>
                </div>

                <div className="pt-3 lg:pt-0 lg:pl-5">
                    <div className="text-xs font-medium text-[#5e7180]">Automation Time Saved</div>
                    <div className="text-2xl font-bold text-[#162633] tabular-nums mt-1">
                        {summary?.estimatedHoursSaved ?? 0} hrs
                    </div>
                    <div className="text-[11px] text-[#5e7180] mt-1">
                        {summary?.totalAiAssists ?? 0} AI drafts · {summary?.autoRepliesTriggered ?? 0} auto-replies
                    </div>
                </div>

                <div className="pt-3 lg:pt-0 lg:pl-5">
                    <div className="text-xs font-medium text-[#5e7180]">Queued & Evergreen</div>
                    <div className="text-2xl font-bold text-[#162633] tabular-nums mt-1">
                        {summary?.totalScheduled ?? 0}
                    </div>
                    <div className="text-[11px] text-[#5e7180] mt-1">
                        {mix?.evergreen ?? 0} evergreen posts active
                    </div>
                </div>
            </div>

            {/* Main 8/4 Split Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 14-Day Velocity Area Chart */}
                <div className="lg:col-span-8 bg-white border border-[#dce6ee] rounded-2xl p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                        <div>
                            <h2 className="text-base font-semibold text-[#162633] flex items-center gap-2">
                                <TrendingUpIcon className="size-4 text-[#0f6896]" />
                                14-Day Publishing & Reach Velocity
                            </h2>
                            <p className="text-xs text-[#5e7180] mt-0.5">
                                Past 10 days of published performance plus your next 3 scheduled days.
                            </p>
                        </div>

                        <div className="inline-flex rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-0.5 self-start sm:self-auto">
                            <button
                                type="button"
                                onClick={() => setChartMetric("reach")}
                                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                                    chartMetric === "reach"
                                        ? "bg-white text-[#162633] shadow-2xs"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                Reach
                            </button>
                            <button
                                type="button"
                                onClick={() => setChartMetric("volume")}
                                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                                    chartMetric === "volume"
                                        ? "bg-white text-[#162633] shadow-2xs"
                                        : "text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                Post Volume
                            </button>
                        </div>
                    </div>

                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            {chartMetric === "reach" ? (
                                <AreaChart data={velocity} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="reachGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0f6896" stopOpacity={0.28} />
                                            <stop offset="95%" stopColor="#8ce0ff" stopOpacity={0.02} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e9f0f5" vertical={false} />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fontSize: 11, fill: "#5e7180" }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 11, fill: "#5e7180" }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(v) => formatNumber(Number(v))}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "#162633",
                                            border: "none",
                                            borderRadius: "12px",
                                            color: "#ffffff",
                                            fontSize: "12px",
                                        }}
                                        itemStyle={{ color: "#8ce0ff" }}
                                        labelStyle={{ color: "#dce6ee", marginBottom: "4px" }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="estimatedReach"
                                        name="Estimated Reach"
                                        stroke="#0f6896"
                                        strokeWidth={2.5}
                                        fill="url(#reachGradient)"
                                    />
                                </AreaChart>
                            ) : (
                                <BarChart data={velocity} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e9f0f5" vertical={false} />
                                    <XAxis
                                        dataKey="label"
                                        tick={{ fontSize: 11, fill: "#5e7180" }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        tick={{ fontSize: 11, fill: "#5e7180" }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: "#162633",
                                            border: "none",
                                            borderRadius: "12px",
                                            color: "#ffffff",
                                            fontSize: "12px",
                                        }}
                                        labelStyle={{ color: "#dce6ee", marginBottom: "4px" }}
                                    />
                                    <Bar dataKey="published" name="Published" fill="#0f6896" radius={[5, 5, 0, 0]} />
                                    <Bar dataKey="scheduled" name="Scheduled" fill="#8ce0ff" radius={[5, 5, 0, 0]} />
                                </BarChart>
                            )}
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Right Rail: Queue Reliability & Content Mix */}
                <div className="lg:col-span-4 space-y-5">
                    <div className="bg-white border border-[#dce6ee] rounded-2xl p-5">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="text-sm font-semibold text-[#162633] flex items-center gap-2">
                                <ServerIcon className="size-4 text-[#0f6896]" />
                                Delivery Reliability
                            </h2>
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#d4f7ea] text-[#116b52]">
                                <span className="size-1.5 rounded-full bg-[#116b52]" />
                                Active
                            </span>
                        </div>

                        <div className="space-y-3 text-xs">
                            <div className="flex items-center justify-between py-1.5 border-b border-[#f0f5f9]">
                                <span className="text-[#5e7180]">Delivered posts</span>
                                <span className="font-semibold text-[#162633] tabular-nums">{queue?.succeeded ?? 0}</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-[#f0f5f9]">
                                <span className="text-[#5e7180]">Automatic retries</span>
                                <span className="font-semibold text-[#162633] tabular-nums">{queue?.retried ?? 0}</span>
                            </div>
                            <div className="flex items-center justify-between py-1.5 border-b border-[#f0f5f9]">
                                <span className="text-[#5e7180]">Failed deliveries</span>
                                <span
                                    className={`font-semibold tabular-nums ${
                                        (queue?.deadLetter ?? 0) > 0 ? "text-rose-600" : "text-emerald-700"
                                    }`}
                                >
                                    {queue?.deadLetter ?? 0}
                                </span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                                <span className="text-[#5e7180]">Retry protection</span>
                                <span className="font-medium text-[#162633]">Up to 3 automatic attempts</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white border border-[#dce6ee] rounded-2xl p-5">
                        <h2 className="text-sm font-semibold text-[#162633] flex items-center gap-2 mb-3">
                            <ClockIcon className="size-4 text-[#0f6896]" />
                            Content Mix
                        </h2>
                        <div className="space-y-3">
                            {[
                                {
                                    label: "Evergreen Relay posts",
                                    value: mix?.evergreen ?? 0,
                                    total: Math.max(1, mix?.totalPosts ?? 1),
                                    color: "bg-[#0f6896]",
                                },
                                {
                                    label: "Posts with media",
                                    value: mix?.withMedia ?? 0,
                                    total: Math.max(1, mix?.totalPosts ?? 1),
                                    color: "bg-[#8ce0ff]",
                                },
                                {
                                    label: "AI-assisted drafts",
                                    value: mix?.aiAssisted ?? 0,
                                    total: Math.max(1, (mix?.totalPosts ?? 1) + (mix?.aiAssisted ?? 0)),
                                    color: "bg-[#162633]",
                                },
                            ].map((row) => {
                                const pct = Math.min(100, Math.round((row.value / row.total) * 100));
                                return (
                                    <div key={row.label}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="text-[#3d4e5c]">{row.label}</span>
                                            <span className="font-semibold text-[#162633] tabular-nums">{row.value}</span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-[#edf3f8] overflow-hidden">
                                            <div
                                                className={`h-full rounded-full ${row.color}`}
                                                style={{ width: `${Math.max(pct, row.value > 0 ? 8 : 0)}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Channel Distribution Bar Chart + Breakdown Table */}
            <div className="bg-white border border-[#dce6ee] rounded-2xl p-5 sm:p-6">
                <div className="mb-5">
                    <h2 className="text-base font-semibold text-[#162633]">Channel Breakdown</h2>
                    <p className="text-xs text-[#5e7180] mt-0.5">
                        Published vs. queued volume and estimated reach across connected social channels.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-7 h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={channels} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#e9f0f5" vertical={false} />
                                <XAxis
                                    dataKey="label"
                                    tick={{ fontSize: 12, fill: "#3d4e5c" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fontSize: 11, fill: "#5e7180" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: "#162633",
                                        border: "none",
                                        borderRadius: "12px",
                                        color: "#ffffff",
                                        fontSize: "12px",
                                    }}
                                />
                                <Bar dataKey="published" name="Published" fill="#162633" radius={[6, 6, 0, 0]} />
                                <Bar dataKey="scheduled" name="Scheduled" fill="#8ce0ff" radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="lg:col-span-5 divide-y divide-[#eef3f7]">
                        {channels.map((ch) => (
                            <div key={ch.platform} className="py-3 flex items-center justify-between gap-3">
                                <div>
                                    <div className="text-sm font-semibold text-[#162633]">{ch.label}</div>
                                    <div className="text-xs text-[#5e7180]">
                                        {ch.published} published · {ch.scheduled} queued
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm font-bold text-[#0f6896] tabular-nums">
                                        {formatNumber(ch.estimatedReach)}
                                    </div>
                                    <div className="text-[11px] text-[#5e7180]">est. reach</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
