import { useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowUpRightIcon,
    CheckIcon,
    ChevronDownIcon,
    LockIcon,
    RefreshCwIcon,
    SparklesIcon,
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

function decisionMeta(decision: AudiencePersonaFeedback["decision"]) {
    if (decision === "engage") {
        return { label: "Would engage", dot: "bg-[#0d8a64]", text: "text-[#0d7354]" };
    }
    if (decision === "read") {
        return { label: "Would read", dot: "bg-[#0f6896]", text: "text-[#0f6896]" };
    }
    return { label: "Scrolled past", dot: "bg-[#d1435b]", text: "text-[#b8324a]" };
}

function metricMeterColor(value: number) {
    if (value >= 80) return "bg-[#162633]";
    if (value >= 65) return "bg-[#0f6896]";
    return "bg-[#b45309]";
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
            <div className="bg-white rounded-2xl border border-[#dce6ee] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#162633]">Audience Focus Group</span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#f2f6f9] text-[#5e7180]">
                            <LockIcon className="size-2.5" />
                            Pro
                        </span>
                    </div>
                    <p className="text-xs text-[#647888]">
                        Score drafts with 4 reader personas before publishing.
                    </p>
                </div>

                <Link
                    to="/dashboard/settings#billing"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                >
                    <span>Upgrade to Pro</span>
                    <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                </Link>
            </div>
        );
    }

    const hasDraft = content.trim().length >= 10;
    const delta = report && previousScore !== null ? report.overallScore - previousScore : null;

    return (
        <div className="bg-white rounded-2xl border border-[#dce6ee] overflow-hidden">
            {/* Editorial Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#e8eff4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                    <h3 className="text-sm font-semibold text-[#162633] tracking-tight">
                        Audience Focus Group
                    </h3>
                    <p className="text-xs text-[#647888]">
                        Pre-flight reader review across 4 personas before publishing.
                    </p>
                </div>

                <button
                    type="button"
                    disabled={loading || !hasDraft}
                    onClick={() => void onRunTest()}
                    className={
                        report
                            ? "inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#d6e2ec] bg-white hover:bg-[#f5f9fc] text-[#162633] text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 shrink-0"
                            : "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#162633] hover:bg-[#20374a] text-white text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 shrink-0"
                    }
                >
                    {loading ? (
                        <>
                            <RefreshCwIcon className="size-3.5 animate-spin text-[#0f6896]" />
                            <span>Reviewing draft...</span>
                        </>
                    ) : report ? (
                        <>
                            <RefreshCwIcon className="size-3.5 text-[#5e7180]" />
                            <span>Re-score draft</span>
                        </>
                    ) : (
                        <>
                            <SparklesIcon className="size-3.5 text-[#8ce0ff]" />
                            <span>Test before posting</span>
                        </>
                    )}
                </button>
            </div>

            {/* Loading Skeleton */}
            {loading && !report && (
                <div className="divide-y divide-[#e8eff4]">
                    <div className="px-5 sm:px-6 py-4 text-xs text-[#5e7180]">
                        Running pre-flight check with Skeptical Founder, Busy Scroller, Target Buyer, and Industry Peer...
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#e8eff4]">
                        {PREVIEW_PERSONAS.map((p) => (
                            <div key={p.name} className="bg-white p-5 animate-pulse space-y-3">
                                <div className="flex items-center gap-2.5">
                                    <div className="size-7 rounded-full bg-[#e6eef4]" />
                                    <div className="space-y-1.5">
                                        <div className="h-3 w-24 bg-[#e2ebf1] rounded" />
                                        <div className="h-2.5 w-16 bg-[#eef3f7] rounded" />
                                    </div>
                                </div>
                                <div className="h-3 w-full bg-[#eef3f7] rounded" />
                                <div className="h-3 w-3/4 bg-[#eef3f7] rounded" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Empty Prompt Hint */}
            {!loading && !report && (
                <div className="px-5 sm:px-6 py-3.5 bg-[#fafcfd] flex flex-wrap items-center justify-between gap-2 text-xs text-[#647888]">
                    <span>
                        {hasDraft
                            ? "Draft ready. Run a pre-flight score to check hook strength, clarity, and reply pull."
                            : "Write or generate a caption above to unlock the 4-persona reader score."}
                    </span>
                    <span className="text-[11px] font-medium text-[#4b6070] tabular-nums">1 AI credit</span>
                </div>
            )}

            {/* Redesigned Editorial Scorecard */}
            {report && (
                <div>
                    {/* Overall Score & Editorial Verdict */}
                    <div className="px-5 sm:px-6 py-5 border-b border-[#e8eff4] flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                        <div className="flex items-baseline gap-1 shrink-0">
                            <span className="text-[42px] leading-none font-semibold tracking-tight tabular-nums text-[#162633]">
                                {report.overallScore}
                            </span>
                            <span className="text-sm font-normal text-[#8ea1b0] tabular-nums">/100</span>
                        </div>

                        <div className="hidden sm:block w-px h-10 bg-[#e8eff4] shrink-0" />

                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7c92a2]">
                                    Panel verdict
                                </span>
                                {delta !== null && delta !== 0 && (
                                    <span
                                        className={`text-[11px] font-semibold tabular-nums ${
                                            delta > 0 ? "text-[#0d7354]" : "text-[#b45309]"
                                        }`}
                                    >
                                        {delta > 0 ? `+${delta}` : delta} from {previousScore}
                                    </span>
                                )}
                            </div>
                            <p className="text-sm sm:text-[15px] font-medium text-[#162633] leading-snug">
                                {report.verdict}
                            </p>
                        </div>
                    </div>

                    {/* 4-Column Tabular Score Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#e8eff4] border-b border-[#e8eff4]">
                        {[
                            { label: "Hook", value: report.scores.hook },
                            { label: "Scroll-Stop", value: report.scores.scrollStop },
                            { label: "Clarity", value: report.scores.clarity },
                            { label: "Reply Pull", value: report.scores.replyBait },
                        ].map((m) => (
                            <div key={m.label} className="bg-[#fafcfd] px-4 sm:px-5 py-3.5 space-y-2">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[11px] font-medium text-[#647888]">{m.label}</span>
                                    <span className="text-sm font-semibold text-[#162633] tabular-nums">
                                        {m.value}
                                    </span>
                                </div>
                                <div className="h-[2px] w-full bg-[#e3ecf2] overflow-hidden rounded-full">
                                    <div
                                        className={`h-full transition-all duration-500 ${metricMeterColor(m.value)}`}
                                        style={{ width: `${m.value}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Main Friction Editor's Note */}
                    <div className="px-5 sm:px-6 py-4 border-b border-[#e8eff4] bg-white">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c92a2]">
                            Main friction
                        </div>
                        <div className="mt-1.5 border-l-2 border-[#162633] pl-3.5 space-y-1">
                            <p className="text-[13px] font-medium text-[#162633] leading-snug">
                                &ldquo;{report.weakLine}&rdquo;
                            </p>
                            <p className="text-xs text-[#5e7180] leading-relaxed">{report.whyItHurts}</p>
                        </div>
                    </div>

                    {/* Seamless 2x2 Hairline Persona Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#e8eff4]">
                        {report.personas.map((persona) => {
                            const meta = decisionMeta(persona.decision);
                            return (
                                <div key={persona.id} className="bg-white p-5 flex flex-col justify-between gap-3.5">
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={persona.avatar}
                                                    alt={persona.name}
                                                    className="size-7 rounded-full object-cover ring-1 ring-[#e2ebf1] shrink-0"
                                                />
                                                <div className="min-w-0 leading-tight">
                                                    <div className="text-[13px] font-semibold text-[#162633] truncate">
                                                        {persona.name}
                                                    </div>
                                                    <div className="text-[11px] text-[#6c8090] truncate">
                                                        {persona.role}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                                                <span className={`size-1.5 rounded-full ${meta.dot}`} />
                                                <span className={`text-[11px] font-medium ${meta.text}`}>
                                                    {meta.label}
                                                </span>
                                                <span className="text-[11px] font-semibold text-[#162633] tabular-nums pl-0.5">
                                                    {persona.score}
                                                </span>
                                            </div>
                                        </div>

                                        <p className="text-[13px] text-[#243746] leading-relaxed">
                                            &ldquo;{persona.reaction}&rdquo;
                                        </p>
                                    </div>

                                    <p className="text-xs text-[#5e7180] leading-relaxed pt-2.5 border-t border-[#f0f4f8]">
                                        <span className="font-semibold text-[#162633]">Fix: </span>
                                        {persona.suggestion}
                                    </p>
                                </div>
                            );
                        })}
                    </div>

                    {/* Optional Rewrite Preview Drawer */}
                    {showRewrite && (
                        <div className="border-t border-[#e8eff4] bg-[#f7fafc] px-5 sm:px-6 py-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#647888]">
                                    Suggested rewrite
                                </span>
                                <span className="text-[11px] text-[#7c92a2] tabular-nums">
                                    {report.improvedDraft.length} chars
                                </span>
                            </div>
                            <p className="text-[13px] text-[#162633] whitespace-pre-wrap leading-relaxed">
                                {report.improvedDraft}
                            </p>
                        </div>
                    )}

                    {/* Action Bar */}
                    <div className="px-5 sm:px-6 py-3.5 bg-[#fafcfd] border-t border-[#e8eff4] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <button
                            type="button"
                            onClick={() => setShowRewrite((v) => !v)}
                            className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[#4b6070] hover:text-[#162633] transition-colors"
                        >
                            <span>{showRewrite ? "Hide suggested rewrite" : "Preview suggested rewrite"}</span>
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
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-medium transition-colors disabled:opacity-50"
                        >
                            {loading ? (
                                <>
                                    <RefreshCwIcon className="size-3.5 animate-spin text-[#8ce0ff]" />
                                    <span>Applying &amp; re-scoring...</span>
                                </>
                            ) : (
                                <>
                                    <CheckIcon className="size-3.5 text-[#8ce0ff]" />
                                    <span>Apply fixes &amp; re-score</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
