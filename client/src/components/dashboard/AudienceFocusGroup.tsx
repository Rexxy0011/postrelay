import { useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangleIcon,
    ArrowUpRightIcon,
    CheckIcon,
    ChevronDownIcon,
    LockIcon,
    RefreshCwIcon,
    SparklesIcon,
    TrendingUpIcon,
    UsersIcon,
} from "lucide-react";
import type { AudiencePersonaFeedback, AudiencePreflightReport } from "@/services/api";

interface AudienceFocusGroupProps {
    content: string;
    report: AudiencePreflightReport | null;
    previousScore: number | null;
    loading: boolean;
    locked?: boolean;
    onRunTest: (overrideContent?: string) => Promise<void>;
    onApplyAndRescore: (improvedDraft: string) => Promise<void>;
}

const PREVIEW_PERSONAS = [
    { name: "Maya Chen", role: "Skeptical Founder", avatar: "/avatars/avatar-1.jpg" },
    { name: "Marcus Lewis", role: "Busy Scroller", avatar: "/avatars/avatar-2.jpg" },
    { name: "Priya Desai", role: "Target Buyer", avatar: "/avatars/avatar-3.jpg" },
    { name: "Daniel Brooks", role: "Industry Peer", avatar: "/avatars/avatar-4.jpg" },
];

function scoreTone(score: number) {
    if (score >= 82) {
        return {
            stroke: "#116b52",
            text: "text-[#116b52]",
            bg: "bg-[#d4f7ea]",
            bar: "bg-[#116b52]",
        };
    }
    if (score >= 65) {
        return {
            stroke: "#0f6896",
            text: "text-[#0f6896]",
            bg: "bg-[#edf6fb]",
            bar: "bg-[#0f6896]",
        };
    }
    return {
        stroke: "#b45309",
        text: "text-amber-700",
        bg: "bg-amber-50",
        bar: "bg-amber-500",
    };
}

function decisionPill(decision: AudiencePersonaFeedback["decision"]) {
    if (decision === "engage") {
        return { label: "Would engage", cls: "bg-[#d4f7ea] text-[#116b52]" };
    }
    if (decision === "read") {
        return { label: "Would read", cls: "bg-[#edf6fb] text-[#0f6896]" };
    }
    return { label: "Scrolled past", cls: "bg-rose-50 text-rose-700 border border-rose-200/80" };
}

export function AudienceFocusGroup({
    content,
    report,
    previousScore,
    loading,
    locked = false,
    onRunTest,
    onApplyAndRescore,
}: AudienceFocusGroupProps) {
    const [showRewrite, setShowRewrite] = useState(false);

    if (locked) {
        return (
            <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec] overflow-hidden">
                <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex items-center -space-x-2 shrink-0 opacity-65">
                            {PREVIEW_PERSONAS.map((p) => (
                                <img
                                    key={p.name}
                                    src={p.avatar}
                                    alt={p.name}
                                    className="size-7 rounded-full object-cover ring-2 ring-white grayscale"
                                />
                            ))}
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[#162633]">
                                    Audience Focus Group
                                </span>
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#f3f7fa] border border-[#dce6ee] text-[#5e7180]">
                                    <LockIcon className="size-2.5" />
                                    Pro
                                </span>
                            </div>
                            <p className="text-xs text-[#5e7180]">
                                Upgrade to Pro to score drafts with 4 reader personas before publishing.
                            </p>
                        </div>
                    </div>

                    <Link
                        to="/dashboard/settings#billing"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                        <span>Upgrade to Pro</span>
                        <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                    </Link>
                </div>
            </div>
        );
    }

    const hasDraft = content.trim().length >= 10;
    const tone = scoreTone(report?.overallScore ?? 0);
    const radius = 34;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = report ? circumference - (report.overallScore / 100) * circumference : circumference;
    const delta =
        report && previousScore !== null ? report.overallScore - previousScore : null;

    return (
        <div className="bg-white rounded-2xl border border-[#cde5f4] shadow-[0_14px_38px_-22px_rgba(15,104,150,0.22)] overflow-hidden">
            {/* Header Bar */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#f4fafd] via-[#fbfdfe] to-[#f4fafd] border-b border-[#e3eef5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                        {PREVIEW_PERSONAS.map((p) => (
                            <img
                                key={p.name}
                                src={p.avatar}
                                alt={p.name}
                                className="size-7 rounded-full object-cover ring-2 ring-white"
                            />
                        ))}
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#162633]">
                                Audience Focus Group
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#edf6fb] text-[#0f6896]">
                                Pre-Flight
                            </span>
                        </div>
                        <p className="text-xs text-[#5e7180] truncate">
                            Test your draft against 4 real reader personas before publishing.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    disabled={loading || !hasDraft}
                    onClick={() => void onRunTest()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-45 shrink-0"
                >
                    {loading ? (
                        <>
                            <RefreshCwIcon className="size-3.5 animate-spin text-[#8ce0ff]" />
                            <span>Panel reviewing...</span>
                        </>
                    ) : (
                        <>
                            <SparklesIcon className="size-3.5 text-[#8ce0ff]" />
                            <span>{report ? "Re-Score Draft" : "Test Before Posting"}</span>
                        </>
                    )}
                </button>
            </div>

            {/* Loading State */}
            {loading && !report && (
                <div className="p-5 space-y-4">
                    <div className="flex items-center gap-2.5 text-xs font-medium text-[#0f6896]">
                        <UsersIcon className="size-4" />
                        <span>Gathering feedback from Skeptical Founder, Busy Scroller, Target Buyer, and Industry Peer...</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {PREVIEW_PERSONAS.map((p) => (
                            <div
                                key={p.name}
                                className="rounded-xl border border-[#e6eff5] bg-[#f8fbfd] p-3.5 animate-pulse space-y-2"
                            >
                                <div className="flex items-center gap-2.5">
                                    <img src={p.avatar} alt="" className="size-8 rounded-full object-cover opacity-70" />
                                    <div className="space-y-1 flex-1">
                                        <div className="h-3 w-24 bg-[#dce6ee] rounded" />
                                        <div className="h-2.5 w-20 bg-[#e9f0f5] rounded" />
                                    </div>
                                </div>
                                <div className="h-3 w-full bg-[#e9f0f5] rounded" />
                                <div className="h-3 w-4/5 bg-[#e9f0f5] rounded" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Empty Prompt Hint */}
            {!loading && !report && (
                <div className="px-5 py-3.5 bg-[#fbfdfe] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5e7180]">
                    <span>
                        {hasDraft
                            ? "Draft ready. Click Test Before Posting to score your hook, clarity, and reply potential."
                            : "Write or generate a caption above, then run the 4-persona Focus Group check."}
                    </span>
                    <span className="text-[11px] font-medium text-[#0f6896]">1 AI credit / run</span>
                </div>
            )}

            {/* Live Pre-Flight Report */}
            {report && (
                <div className="p-5 space-y-5">
                    {/* Score Overview + 4 Sub-Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                        <div className="sm:col-span-5 flex items-center gap-4">
                            {/* Circular Gauge */}
                            <div className="relative size-20 shrink-0 flex items-center justify-center">
                                <svg className="size-20 -rotate-90" viewBox="0 0 80 80">
                                    <circle
                                        cx="40"
                                        cy="40"
                                        r={radius}
                                        fill="none"
                                        stroke="#e9f0f5"
                                        strokeWidth="7"
                                    />
                                    <circle
                                        cx="40"
                                        cy="40"
                                        r={radius}
                                        fill="none"
                                        stroke={tone.stroke}
                                        strokeWidth="7"
                                        strokeLinecap="round"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={dashOffset}
                                        className="transition-all duration-700"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className={`text-xl font-bold tabular-nums leading-none ${tone.text}`}>
                                        {report.overallScore}
                                    </span>
                                    <span className="text-[9px] font-medium text-[#7c92a2] uppercase mt-0.5">
                                        / 100
                                    </span>
                                </div>
                            </div>

                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-bold text-[#162633]">{report.verdict}</span>
                                    {delta !== null && delta !== 0 && (
                                        <span
                                            className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                                                delta > 0
                                                    ? "bg-[#d4f7ea] text-[#116b52]"
                                                    : "bg-amber-50 text-amber-700"
                                            }`}
                                        >
                                            <TrendingUpIcon className="size-3" />
                                            {delta > 0 ? `+${delta}` : delta} ({previousScore} → {report.overallScore})
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 4 Rubric Bars */}
                        <div className="sm:col-span-7 grid grid-cols-2 gap-x-4 gap-y-2.5">
                            {[
                                { label: "Hook Strength", value: report.scores.hook },
                                { label: "Scroll-Stop", value: report.scores.scrollStop },
                                { label: "Clarity", value: report.scores.clarity },
                                { label: "Reply Bait", value: report.scores.replyBait },
                            ].map((m) => {
                                const mTone = scoreTone(m.value);
                                return (
                                    <div key={m.label} className="space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="text-[#4b6070] font-medium">{m.label}</span>
                                            <span className="font-bold text-[#162633] tabular-nums">{m.value}</span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-[#eef3f7] overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${mTone.bar}`}
                                                style={{ width: `${m.value}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Weak Line Diagnosis */}
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-4 py-3 flex items-start gap-2.5">
                        <AlertTriangleIcon className="size-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="text-xs space-y-0.5 min-w-0">
                            <div className="font-semibold text-[#162633]">
                                Biggest friction point:{" "}
                                <span className="font-normal text-amber-900">
                                    &ldquo;{report.weakLine}&rdquo;
                                </span>
                            </div>
                            <p className="text-[#5e7180] leading-relaxed">{report.whyItHurts}</p>
                        </div>
                    </div>

                    {/* 4 Persona Reaction Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {report.personas.map((persona) => {
                            const pill = decisionPill(persona.decision);
                            return (
                                <div
                                    key={persona.id}
                                    className="rounded-xl border border-[#e2ebf1] bg-[#fbfdfe] p-3.5 space-y-2.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <img
                                                src={persona.avatar}
                                                alt={persona.name}
                                                className="size-8 rounded-full object-cover ring-1 ring-[#d9e4ec] shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[#162633] truncate">
                                                    {persona.name}
                                                </div>
                                                <div className="text-[11px] text-[#5e7180] truncate">{persona.role}</div>
                                            </div>
                                        </div>
                                        <span
                                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${pill.cls}`}
                                        >
                                            {pill.label} · {persona.score}
                                        </span>
                                    </div>

                                    <p className="text-xs text-[#20374a] leading-relaxed">
                                        &ldquo;{persona.reaction}&rdquo;
                                    </p>

                                    <div className="pt-2 border-t border-[#eef3f7] text-[11px] text-[#0f6896] flex items-start gap-1.5">
                                        <ArrowUpRightIcon className="size-3.5 shrink-0 mt-0.5" />
                                        <span>{persona.suggestion}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Preview Improved Draft Collapsible */}
                    {showRewrite && (
                        <div className="rounded-xl border border-[#c8e7f6] bg-[#f4fafd] p-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-[#0f6896]">
                                    Panel-Optimized Rewrite
                                </span>
                                <span className="text-[11px] text-[#5e7180]">
                                    {report.improvedDraft.length} chars
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm text-[#162633] whitespace-pre-wrap leading-relaxed">
                                {report.improvedDraft}
                            </p>
                        </div>
                    )}

                    {/* 1-Click Fix & Re-Score Action Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                        <button
                            type="button"
                            onClick={() => setShowRewrite((v) => !v)}
                            className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[#3d4e5c] hover:text-[#0f6896] transition-colors"
                        >
                            <span>{showRewrite ? "Hide optimized rewrite" : "Preview panel-optimized rewrite"}</span>
                            <ChevronDownIcon
                                className={`size-3.5 transition-transform ${showRewrite ? "rotate-180" : ""}`}
                            />
                        </button>

                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => {
                                setShowRewrite(false);
                                void onApplyAndRescore(report.improvedDraft);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
                        >
                            {loading ? (
                                <>
                                    <RefreshCwIcon className="size-3.5 animate-spin" />
                                    <span>Applying &amp; Re-Scoring...</span>
                                </>
                            ) : (
                                <>
                                    <CheckIcon className="size-3.5 stroke-[2.5]" />
                                    <span>Apply Panel Fixes &amp; Re-Score</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
