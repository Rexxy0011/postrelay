import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
    ArrowRightIcon,
    CalendarDaysIcon,
    CheckIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ClockIcon,
    HashIcon,
    ImageIcon,
    MessageSquareIcon,
    PlusIcon,
    SparklesIcon,
    TrendingUpIcon,
    ZapIcon,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiTiktok, SiX } from "@icons-pack/react-simple-icons";

function MiniLinkedIn({ className = "size-2.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

function useReducedMotion(): boolean {
    const [reduced, setReduced] = useState(() => {
        if (typeof window === "undefined" || !window.matchMedia) return false;
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    });

    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    return reduced;
}

/* 1. PUBLISH: Layered Composer Window + Animated Floating Schedule Date Picker */
const PUBLISH_SLOTS = [
    {
        day: "10",
        col: 4,
        row: 1,
        time12: "10:00 AM",
        shortLabel: "Dec 10, 10:00",
        activeChannels: [0, 1, 2],
        caption: "Launch teaser drops Thursday. Queue every channel in one click.",
    },
    {
        day: "16",
        col: 3,
        row: 2,
        time12: "12:30 PM",
        shortLabel: "Dec 16, 12:30",
        activeChannels: [0, 2, 3],
        caption: "Midweek product walkthrough ready across LinkedIn, X, and IG.",
    },
    {
        day: "21",
        col: 1,
        row: 3,
        time12: "3:00 PM",
        shortLabel: "Dec 21, 15:00",
        activeChannels: [0, 1, 2, 3, 4],
        caption: "Launch day starts this Sunday. Queue everything in one click.",
    },
    {
        day: "24",
        col: 4,
        row: 3,
        time12: "6:00 PM",
        shortLabel: "Dec 24, 18:00",
        activeChannels: [0, 2, 3, 4],
        caption: "Holiday recap scheduled ahead so your feed never goes quiet.",
    },
];

const PUBLISH_MINI_DAYS = [
    "", "", "1", "2", "3", "4", "5",
    "6", "7", "8", "9", "10", "11", "12",
    "13", "14", "15", "16", "17", "18", "19",
    "20", "21", "22", "23", "24", "25", "26",
];

function PublishStage() {
    const reducedMotion = useReducedMotion();
    const [slotIdx, setSlotIdx] = useState(2);
    const [confirmed, setConfirmed] = useState(false);

    useEffect(() => {
        if (reducedMotion) return;
        let confirmTimer: number | undefined;
        const interval = window.setInterval(() => {
            setConfirmed(false);
            setSlotIdx((prev) => (prev + 1) % PUBLISH_SLOTS.length);
            confirmTimer = window.setTimeout(() => setConfirmed(true), 780);
        }, 2600);

        confirmTimer = window.setTimeout(() => setConfirmed(true), 900);

        return () => {
            window.clearInterval(interval);
            if (confirmTimer) window.clearTimeout(confirmTimer);
        };
    }, [reducedMotion]);

    const slot = PUBLISH_SLOTS[slotIdx];
    const pointerLeft = `${((slot.col + 0.58) / 7) * 100}%`;
    const pointerTop = `${((slot.row + 0.62) / 4) * 100}%`;

    return (
        <div className="relative h-[290px] sm:h-[340px] w-full rounded-2xl bg-[#f1c4ff] overflow-hidden select-none p-3 sm:p-5">
            {/* Back Window: Create Post Composer */}
            <div className="w-[76%] sm:w-[78%] bg-white rounded-xl shadow-[0_12px_32px_rgba(22,38,51,0.12)] border border-black/5 p-2.5 sm:p-4 flex flex-col justify-between h-[242px] sm:h-[272px] mt-2 sm:mt-3">
                <div className="space-y-2 sm:space-y-3">
                    <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-semibold text-[#162633]">
                        <span>Create Post</span>
                        <span className="text-[9px] sm:text-[10px] font-normal text-[#5e7180] bg-[#f3f7fa] px-1.5 sm:px-2 py-0.5 rounded-full">
                            Tags ▾
                        </span>
                    </div>

                    {/* Profile avatar row with active channel pulses */}
                    <div className="flex items-center gap-1.5 sm:gap-2">
                        {[
                            { bg: "bg-[#ffe09e]", badgeBg: "bg-[#ed0274]", icon: <SiInstagram className="size-1.5 sm:size-2 text-white" /> },
                            { bg: "bg-[#d5f3ff]", badgeBg: "bg-[#111111]", icon: <SiTiktok className="size-1.5 sm:size-2 text-white" /> },
                            { bg: "bg-[#d4f7ea]", badgeBg: "bg-[#2967b3]", icon: <MiniLinkedIn className="size-1.5 sm:size-2 text-white" /> },
                            { bg: "bg-[#ebe3ff]", badgeBg: "bg-[#111111]", icon: <SiX className="size-1.5 sm:size-2 text-white" /> },
                            { bg: "bg-[#ffe3d9]", badgeBg: "bg-[#1876f2]", icon: <SiFacebook className="size-1.5 sm:size-2 text-white" /> },
                        ].map((item, i) => {
                            const isActive = slot.activeChannels.includes(i);
                            return (
                                <div
                                    key={i}
                                    className={`relative size-6 sm:size-8 rounded-md sm:rounded-lg ${item.bg} border flex items-center justify-center text-[9px] sm:text-[11px] font-bold text-[#162633] transition-all duration-500 ${
                                        isActive
                                            ? "border-[#0f6896]/50 ring-2 ring-[#8ce0ff]/80 scale-105 opacity-100"
                                            : "border-[#162633]/10 opacity-45 scale-95"
                                    }`}
                                >
                                    AR
                                    <span
                                        className={`absolute -bottom-1 -right-1 size-3 sm:size-3.5 rounded-full ${item.badgeBg} ring-1 sm:ring-2 ring-white flex items-center justify-center`}
                                    >
                                        {item.icon}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {/* Post text area */}
                    <div className="rounded-lg border border-[#e9f0f5] bg-[#fbfdfe] p-2 sm:p-2.5 space-y-2 sm:space-y-3">
                        <p
                            key={slot.day}
                            className="text-[10px] sm:text-xs text-[#162633] leading-snug min-h-[28px] sm:min-h-[32px] animate-stage-pop"
                        >
                            {slot.caption}
                        </p>
                        <div className="flex items-center gap-1.5 sm:gap-2 text-[#5e7180]">
                            <ImageIcon className="size-2.5 sm:size-3" />
                            <HashIcon className="size-2.5 sm:size-3" />
                            <CalendarDaysIcon className="size-2.5 sm:size-3 text-[#0f6896]" />
                            <span className="ml-auto text-[9px] sm:text-[10px] text-[#5e7180]">+ Thread</span>
                        </div>
                    </div>

                    {/* Quick topic tags */}
                    <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                        {["Launch", "CreatorTips", "PostRelay"].map((t) => (
                            <span
                                key={t}
                                className="text-[8.5px] sm:text-[10px] text-[#3d4e5c] bg-[#f3f7fa] border border-[#d9e4ec] px-1.5 sm:px-2 py-0.5 rounded-md"
                            >
                                ↗ {t}
                            </span>
                        ))}
                    </div>
                </div>

                {/* Composer bottom bar */}
                <div className="flex items-center justify-between pt-2 border-t border-[#e9f0f5] text-[9px] sm:text-[10px]">
                    <span className="text-[#5e7180]">Save Draft</span>
                    <div className="flex items-center gap-1.5">
                        <span
                            key={slot.shortLabel}
                            className="hidden sm:inline-block px-2 py-1 rounded-md bg-[#edf6fb] text-[#0f6896] font-medium tabular-nums animate-stage-pop"
                        >
                            {slot.shortLabel}
                        </span>
                        <span
                            className={`px-2 sm:px-2.5 py-1 rounded-md font-semibold transition-all duration-300 inline-flex items-center gap-1 ${
                                confirmed
                                    ? "bg-[#d4f7ea] text-[#116b52]"
                                    : "bg-[#8ce0ff] text-[#162633]"
                            }`}
                        >
                            {confirmed && <CheckIcon className="size-2.5" />}
                            {confirmed ? "Queued" : "Schedule Post"}
                        </span>
                    </div>
                </div>
            </div>

            {/* Foreground Floating Calendar Popover (animated date picking + gliding pointer) */}
            <div className="animate-stage-float flex flex-col justify-between absolute top-3 right-2.5 sm:top-4 sm:right-4 w-[138px] sm:w-[188px] bg-white rounded-xl shadow-[0_18px_40px_rgba(22,38,51,0.18)] border border-black/5 p-2 sm:p-3 space-y-1.5 sm:space-y-2.5">
                <div className="flex items-center justify-between text-[9.5px] sm:text-[11px] font-semibold text-[#162633]">
                    <span>Dec 2026</span>
                    <div className="flex items-center gap-0.5 sm:gap-1 text-[#5e7180]">
                        <ChevronLeftIcon className="size-2.5 sm:size-3" />
                        <ChevronRightIcon className="size-2.5 sm:size-3" />
                    </div>
                </div>

                <div className="space-y-0.5 sm:space-y-1">
                    {/* Weekday header row */}
                    <div className="grid grid-cols-7 text-center text-[7.5px] sm:text-[9px] text-[#5e7180]">
                        {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
                            <span key={idx} className="font-semibold">
                                {d}
                            </span>
                        ))}
                    </div>

                    {/* Interactive date grid with gliding cursor */}
                    <div className="relative grid grid-cols-7 gap-y-0.5 sm:gap-y-1 text-center text-[7.5px] sm:text-[9px]">
                        {PUBLISH_MINI_DAYS.map((d, idx) => {
                            const isPicked = d === slot.day;
                            const isPreviouslyQueued =
                                d !== "" &&
                                PUBLISH_SLOTS.some((s, i) => i < slotIdx && s.day === d);
                            return (
                                <span
                                    key={idx}
                                    className={`relative py-0.5 rounded-sm sm:rounded-md transition-all duration-300 ${
                                        isPicked
                                            ? "bg-[#8ce0ff] text-[#162633] font-bold scale-105 shadow-2xs"
                                            : isPreviouslyQueued
                                              ? "bg-[#edf6fb] text-[#0f6896] font-semibold"
                                              : d
                                                ? "text-[#3d4e5c]"
                                                : ""
                                    }`}
                                >
                                    {isPicked && !reducedMotion && (
                                        <span
                                            key={`ripple-${slot.day}`}
                                            className="pointer-events-none absolute inset-0 rounded-sm sm:rounded-md border border-[#0f6896]/60 animate-stage-ripple"
                                        />
                                    )}
                                    {d}
                                </span>
                            );
                        })}

                        {/* Gliding UI Pointer */}
                        {!reducedMotion && (
                            <span
                                aria-hidden="true"
                                style={{ left: pointerLeft, top: pointerTop }}
                                className="pointer-events-none absolute z-10 -translate-x-1/4 -translate-y-1/4 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                            >
                                <svg
                                    viewBox="0 0 18 18"
                                    className={`size-3.5 sm:size-4 drop-shadow-[0_2px_4px_rgba(22,38,51,0.35)] transition-transform duration-150 ${
                                        confirmed ? "scale-90" : "scale-100"
                                    }`}
                                >
                                    <path
                                        d="M2.5 1.8L14.5 9.2L9.3 10.3L7.1 15.2L2.5 1.8Z"
                                        fill="#162633"
                                        stroke="#ffffff"
                                        strokeWidth="1.5"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </span>
                        )}
                    </div>
                </div>

                <div className="pt-1 sm:pt-1.5 border-t border-[#e9f0f5] space-y-1 sm:space-y-1.5">
                    <div className="text-[8px] sm:text-[9px] font-medium text-[#5e7180]">Select Time</div>
                    <div
                        key={slot.time12}
                        className="flex items-center justify-between rounded-md bg-[#d5f3ff] px-1.5 sm:px-2 py-0.5 sm:py-1 text-[8.5px] sm:text-[10px] font-semibold text-[#162633] animate-stage-pop"
                    >
                        <span className="inline-flex items-center gap-1 tabular-nums">
                            <ClockIcon className="size-2 sm:size-2.5 text-[#0f6896]" /> {slot.time12}
                        </span>
                        <span className="text-[7.5px] sm:text-[9px] font-normal text-[#0f6896]">UTC</span>
                    </div>
                    <div className="flex items-center justify-between pt-0.5 text-[7.5px] sm:text-[9px] text-[#5e7180]">
                        <span>← Actions</span>
                        <span
                            className={`inline-flex items-center gap-0.5 font-semibold transition-colors duration-300 ${
                                confirmed ? "text-[#116b52]" : "text-[#162633]"
                            }`}
                        >
                            <CheckIcon className="size-2 sm:size-2.5" /> Done
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

/* 2. AI STUDIO: Layered Kanban Ideas Board + Live Typing & Generating AI Modal */
const AI_PROMPTS = [
    {
        prompt: "Our new creator scheduling app",
        tone: "Friendly · Indie founders",
        readyTitle: "Announcing our AI Content Studio",
        readyImg: "/samples/img-4.jpg",
        tags: [
            { label: "Launch", cls: "bg-[#ebe3ff] text-[#5535b5]" },
            { label: "Photo", cls: "bg-[#d4f7ea] text-[#116b52]" },
        ],
    },
    {
        prompt: "Behind-the-scenes launch thread",
        tone: "Crisp · Product builders",
        readyTitle: "How we cut weekly prep to 18 mins",
        readyImg: "/samples/img-1.jpg",
        tags: [
            { label: "Thread", cls: "bg-[#fff0cc] text-[#8a5d07]" },
            { label: "Story", cls: "bg-[#d5f3ff] text-[#0f6896]" },
        ],
    },
    {
        prompt: "5 batching habits for busy teams",
        tone: "Helpful · Solopreneurs",
        readyTitle: "Weekly creator batching playbook",
        readyImg: "/samples/img-2.jpg",
        tags: [
            { label: "Tips", cls: "bg-[#fff0cc] text-[#8a5d07]" },
            { label: "Carousel", cls: "bg-[#d4f7ea] text-[#116b52]" },
        ],
    },
];

function AiStudioStage() {
    const reducedMotion = useReducedMotion();
    const [promptIdx, setPromptIdx] = useState(0);
    const [typedCount, setTypedCount] = useState(AI_PROMPTS[0].prompt.length);
    const [phase, setPhase] = useState<"typing" | "generating" | "done">("done");
    const [boardIdx, setBoardIdx] = useState(0);

    useEffect(() => {
        if (reducedMotion) return;
        let cancelled = false;
        const timers: number[] = [];

        const runCycle = (idx: number) => {
            if (cancelled) return;
            const fullText = AI_PROMPTS[idx].prompt;
            setPromptIdx(idx);
            setPhase("typing");
            setTypedCount(0);

            const charInterval = Math.max(36, Math.floor(1500 / fullText.length));
            for (let i = 1; i <= fullText.length; i++) {
                timers.push(
                    window.setTimeout(() => {
                        if (!cancelled) setTypedCount(i);
                    }, i * charInterval)
                );
            }

            const genStart = fullText.length * charInterval + 260;
            timers.push(
                window.setTimeout(() => {
                    if (!cancelled) setPhase("generating");
                }, genStart)
            );

            const doneStart = genStart + 1150;
            timers.push(
                window.setTimeout(() => {
                    if (!cancelled) {
                        setPhase("done");
                        setBoardIdx(idx);
                    }
                }, doneStart)
            );

            timers.push(
                window.setTimeout(() => {
                    if (!cancelled) runCycle((idx + 1) % AI_PROMPTS.length);
                }, doneStart + 1850)
            );
        };

        timers.push(window.setTimeout(() => runCycle(1), 1600));

        return () => {
            cancelled = true;
            timers.forEach((t) => window.clearTimeout(t));
        };
    }, [reducedMotion]);

    const currentPrompt = AI_PROMPTS[promptIdx];
    const readyCard = AI_PROMPTS[boardIdx];
    const displayedPrompt = reducedMotion
        ? currentPrompt.prompt
        : currentPrompt.prompt.slice(0, typedCount);

    return (
        <div className="relative h-[290px] sm:h-[340px] w-full rounded-2xl bg-[#9ee6ff] overflow-hidden select-none p-3 sm:p-5">
            {/* Back Window: Kanban Content Board */}
            <div className="ml-auto w-[84%] sm:w-[82%] bg-white rounded-xl shadow-[0_12px_32px_rgba(22,38,51,0.12)] border border-black/5 p-3 sm:p-3.5 h-[252px] sm:h-[290px] mt-2 overflow-hidden">
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#e9f0f5]">
                    <div>
                        <div className="text-xs font-semibold text-[#162633]">AI Studio</div>
                        <div className="flex items-center gap-2.5 text-[9px] text-[#5e7180] mt-0.5">
                            <span className="text-[#162633] font-semibold">Ideas</span>
                            <span>Templates</span>
                            <span>History</span>
                        </div>
                    </div>
                    <span className="text-[9px] font-medium px-2 py-0.5 rounded-md bg-[#d5f3ff] text-[#0f6896]">
                        Board
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                    {/* Column 1: Drafts */}
                    <div className="rounded-lg bg-[#f3f7fa] p-2 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[#162633]">
                            <span>Drafts</span>
                            <span className="text-[#5e7180]">4</span>
                        </div>
                        <div className="bg-white rounded-lg p-1.5 border border-[#e9f0f5] space-y-1.5">
                            <img src="/samples/img-4.jpg" alt="" className="w-full h-16 object-cover rounded-md" />
                            <p className="text-[9px] font-medium text-[#162633] leading-tight">
                                Announcing our AI Content Studio
                            </p>
                            <div className="flex gap-1">
                                <span className="text-[8px] px-1.5 py-0.5 rounded bg-[#ebe3ff] text-[#5535b5]">Launch</span>
                                <span className="text-[8px] px-1.5 py-0.5 rounded bg-[#d4f7ea] text-[#116b52]">Photo</span>
                            </div>
                        </div>
                    </div>

                    {/* Column 2: Ready (pops in newly generated card) */}
                    <div className="rounded-lg bg-[#f3f7fa] p-2 space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-[#162633]">
                            <span>Ready</span>
                            <span
                                className={`tabular-nums transition-colors duration-300 ${
                                    phase === "done" ? "text-[#116b52] font-bold" : "text-[#5e7180]"
                                }`}
                            >
                                {phase === "done" ? 3 : 2}
                            </span>
                        </div>
                        <div
                            key={readyCard.readyTitle}
                            className={`bg-white rounded-lg p-1.5 border space-y-1.5 transition-all duration-300 animate-stage-pop ${
                                phase === "done"
                                    ? "border-[#8ce0ff] ring-2 ring-[#8ce0ff]/40 shadow-xs"
                                    : "border-[#e9f0f5]"
                            }`}
                        >
                            <div className="relative">
                                <img src={readyCard.readyImg} alt="" className="w-full h-16 object-cover rounded-md" />
                                {phase === "done" && (
                                    <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 text-[7.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#162633]/90 text-[#8ce0ff]">
                                        <SparklesIcon className="size-2" /> New
                                    </span>
                                )}
                            </div>
                            <p className="text-[9px] font-medium text-[#162633] leading-tight line-clamp-2">
                                {readyCard.readyTitle}
                            </p>
                            <div className="flex gap-1">
                                {readyCard.tags.map((t) => (
                                    <span key={t.label} className={`text-[8px] px-1.5 py-0.5 rounded ${t.cls}`}>
                                        {t.label}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div className="text-[9px] text-[#5e7180] text-center py-1 rounded-md border border-dashed border-[#cbd8e2]">
                            + New Idea
                        </div>
                    </div>
                </div>
            </div>

            {/* Foreground Floating AI Generator Modal */}
            <div className="animate-stage-float-alt absolute left-3 sm:left-6 top-9 sm:top-12 w-[178px] sm:w-[228px] bg-white rounded-xl shadow-[0_20px_44px_rgba(22,38,51,0.20)] border border-black/5 p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5">
                <span className="inline-flex items-center gap-1 text-[9px] font-semibold px-2 py-0.5 rounded-md bg-[#ebe3ff] text-[#5535b5]">
                    <SparklesIcon className={`size-2.5 ${phase === "generating" ? "animate-spin" : ""}`} /> Generate with AI
                </span>
                <div className="text-[11px] font-semibold text-[#162633]">
                    Turn one idea into ready posts
                </div>
                <div className="space-y-1">
                    <div className="text-[9px] text-[#5e7180]">What is your post about?</div>
                    <div
                        className={`rounded-lg border px-2.5 py-1.5 text-[10px] text-[#162633] min-h-[28px] flex items-center transition-colors ${
                            phase === "typing"
                                ? "border-[#0f6896]/60 bg-white ring-2 ring-[#8ce0ff]/40"
                                : "border-[#d9e4ec] bg-[#fbfdfe]"
                        }`}
                    >
                        <span className="truncate">{displayedPrompt}</span>
                        {!reducedMotion && phase === "typing" && (
                            <span className="inline-block w-[1.5px] h-3 bg-[#0f6896] ml-0.5 shrink-0 animate-stage-caret" />
                        )}
                    </div>
                </div>
                <div className="space-y-1">
                    <div className="text-[9px] text-[#5e7180]">Tone &amp; audience</div>
                    <div
                        key={currentPrompt.tone}
                        className="rounded-lg border border-[#d9e4ec] bg-[#fbfdfe] px-2.5 py-1.5 text-[10px] text-[#162633] animate-stage-pop"
                    >
                        {currentPrompt.tone}
                    </div>
                </div>
                <div
                    className={`relative overflow-hidden w-full text-center py-1.5 rounded-lg text-[10px] font-semibold transition-all duration-300 flex items-center justify-center gap-1 ${
                        phase === "generating"
                            ? "bg-[#162633] text-white"
                            : phase === "done"
                              ? "bg-[#d4f7ea] text-[#116b52]"
                              : "bg-[#8ce0ff] text-[#162633]"
                    }`}
                >
                    {phase === "generating" && !reducedMotion && (
                        <span className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-stage-shimmer" />
                    )}
                    {phase === "generating" ? (
                        <>
                            <SparklesIcon className="size-2.5 animate-pulse" />
                            <span>Writing caption...</span>
                        </>
                    ) : phase === "done" ? (
                        <>
                            <CheckIcon className="size-2.5" />
                            <span>Added to Ready</span>
                        </>
                    ) : (
                        <span>Generate Caption</span>
                    )}
                </div>
            </div>
        </div>
    );
}

/* 3. AUTO-ENGAGE: Live Incoming Comment Feed + Animated Keyword Match & Instant Reply */
const ENGAGE_FEED = [
    {
        user: "@maya.creates",
        platform: "Instagram",
        keyword: "free",
        speed: "3 seconds",
        msg: "Is there a free plan to try before upgrading?",
        reply: "Yes, our Starter plan is free forever. Link is in bio!",
    },
    {
        user: "@dev_marcus",
        platform: "X / Twitter",
        keyword: "demo",
        speed: "4 seconds",
        msg: "Can I see a quick demo for LinkedIn carousels?",
        reply: "Yes, connect LinkedIn and X and queue everything in one click.",
    },
    {
        user: "@nina.builds",
        platform: "LinkedIn",
        keyword: "price",
        speed: "2 seconds",
        msg: "What is the price for scheduling across 4 channels?",
        reply: "Pro is $12/mo with unlimited posts and Audience Pre-Flight.",
    },
];

function AutoEngageStage() {
    const reducedMotion = useReducedMotion();
    const [activeIdx, setActiveIdx] = useState(0);
    const [replied, setReplied] = useState(true);

    useEffect(() => {
        if (reducedMotion) return;
        let replyTimer: number | undefined;
        const interval = window.setInterval(() => {
            setReplied(false);
            setActiveIdx((prev) => (prev + 1) % ENGAGE_FEED.length);
            replyTimer = window.setTimeout(() => setReplied(true), 1250);
        }, 3800);

        return () => {
            window.clearInterval(interval);
            if (replyTimer) window.clearTimeout(replyTimer);
        };
    }, [reducedMotion]);

    const current = ENGAGE_FEED[activeIdx];
    const previous = ENGAGE_FEED[(activeIdx + ENGAGE_FEED.length - 1) % ENGAGE_FEED.length];

    return (
        <div className="relative h-[290px] sm:h-[340px] w-full rounded-2xl bg-[#a8f0d8] overflow-hidden select-none p-3 sm:p-5">
            {/* Back Window: Unified Social Comment Stream */}
            <div className="w-[85%] sm:w-[82%] bg-white rounded-xl shadow-[0_12px_32px_rgba(22,38,51,0.12)] border border-black/5 p-3 sm:p-3.5 h-[242px] sm:h-[275px] mt-1.5 sm:mt-2 space-y-2 sm:space-y-2.5 overflow-hidden">
                <div className="flex items-center justify-between pb-2 border-b border-[#e9f0f5]">
                    <span className="text-xs font-semibold text-[#162633]">Community Replies</span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#d4f7ea] text-[#116b52]">
                        <span className="size-1.5 rounded-full bg-[#116b52] animate-pulse" />
                        3 Rules Active
                    </span>
                </div>

                {/* Top live incoming comment */}
                <div
                    key={current.user}
                    className="rounded-lg bg-[#f3f7fa] border border-[#c7ecfc] p-2.5 space-y-1.5 animate-stage-pop"
                >
                    <div className="flex items-center justify-between text-[9px] text-[#5e7180]">
                        <span className="font-semibold text-[#162633]">{current.user}</span>
                        <span>{current.platform}</span>
                    </div>
                    <p className="text-[10px] text-[#3d4e5c]">{current.msg}</p>
                    <div
                        className={`rounded-md px-2 py-1 text-[9px] transition-all duration-300 ${
                            replied
                                ? "bg-[#edfaff] border border-[#c7ecfc] text-[#0f6896]"
                                : "bg-[#fff8e7] border border-[#f6dfa2] text-[#8a5d07]"
                        }`}
                    >
                        {replied ? (
                            <span className="flex items-start justify-between gap-1.5 animate-stage-pop">
                                <span>
                                    <strong>Auto-reply:</strong> {current.reply}
                                </span>
                                <span className="inline-flex items-center gap-0.5 shrink-0 text-[8px] font-semibold text-[#116b52]">
                                    <CheckIcon className="size-2.5" /> Sent
                                </span>
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 font-medium">
                                <SparklesIcon className="size-2.5 animate-pulse" />
                                Matched &ldquo;{current.keyword}&rdquo;, drafting reply...
                            </span>
                        )}
                    </div>
                </div>

                {/* Second answered comment in stream */}
                <div className="rounded-lg bg-[#f3f7fa] border border-[#e9f0f5] p-2.5 space-y-1.5 opacity-80">
                    <div className="flex items-center justify-between text-[9px] text-[#5e7180]">
                        <span className="font-semibold text-[#162633]">{previous.user}</span>
                        <span>{previous.platform}</span>
                    </div>
                    <p className="text-[10px] text-[#3d4e5c] truncate">{previous.msg}</p>
                    <div className="rounded-md bg-[#edfaff] border border-[#c7ecfc] px-2 py-1 text-[9px] text-[#0f6896] truncate">
                        <strong>Auto-reply:</strong> {previous.reply}
                    </div>
                </div>
            </div>

            {/* Foreground Floating Rule Card */}
            <div className="animate-stage-float block absolute bottom-3 right-3 sm:bottom-4 sm:right-4 w-[172px] sm:w-[215px] bg-white rounded-xl shadow-[0_18px_40px_rgba(22,38,51,0.18)] border border-black/5 p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#162633]">
                        <MessageSquareIcon className="size-3 text-[#116b52]" /> Keyword Rule
                    </span>
                    <span className="w-7 h-4 rounded-full bg-[#116b52] p-0.5 flex justify-end items-center">
                        <span className="size-3 rounded-full bg-white" />
                    </span>
                </div>
                <div className="flex flex-wrap gap-1">
                    {["price", "free", "trial", "demo"].map((kw) => {
                        const isMatched = kw === current.keyword;
                        return (
                            <span
                                key={kw}
                                className={`text-[9px] font-medium px-1.5 py-0.5 rounded transition-all duration-300 ${
                                    isMatched
                                        ? "bg-[#116b52] text-white scale-105 ring-2 ring-[#a8f0d8]"
                                        : "bg-[#f3f7fa] text-[#3d4e5c]"
                                }`}
                            >
                                {kw}
                            </span>
                        );
                    })}
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[#e9f0f5] text-[9px]">
                    <span className="text-[#5e7180]">Avg response</span>
                    <span
                        key={current.speed}
                        className="font-semibold text-[#116b52] inline-flex items-center gap-0.5 tabular-nums animate-stage-pop"
                    >
                        <ZapIcon className="size-2.5" /> {current.speed}
                    </span>
                </div>
            </div>
        </div>
    );
}

/* 4. CALENDAR: Animated Monthly Grid Progression + Live Queue Summary */
function CalendarStage() {
    const reducedMotion = useReducedMotion();
    const [step, setStep] = useState(0);

    useEffect(() => {
        if (reducedMotion) return;
        const interval = window.setInterval(() => {
            setStep((prev) => (prev + 1) % 4);
        }, 2100);
        return () => window.clearInterval(interval);
    }, [reducedMotion]);

    const slots = [
        {
            day: "Mon 14",
            img: "/samples/img-2.jpg",
            label: "Published",
            badge: "bg-[#d4f7ea] text-[#116b52]",
            focused: step === 0,
            pulsing: false,
        },
        {
            day: "Wed 16",
            img: "/samples/img-3.jpg",
            label: step === 0 ? "Scheduled" : step === 1 ? "Publishing..." : "Published",
            badge:
                step === 0
                    ? "bg-[#fff0cc] text-[#8a5d07]"
                    : step === 1
                      ? "bg-[#d5f3ff] text-[#0f6896]"
                      : "bg-[#d4f7ea] text-[#116b52]",
            focused: step === 1,
            pulsing: step === 1,
        },
        {
            day: "Fri 18",
            img: "/samples/img-4.jpg",
            label: step >= 2 ? "Scheduled" : "Queued",
            badge: step >= 2 ? "bg-[#fff0cc] text-[#8a5d07]" : "bg-[#d5f3ff] text-[#0f6896]",
            focused: step >= 2,
            pulsing: false,
        },
    ];

    const scheduledCount = step >= 2 ? 13 : 12;

    return (
        <div className="relative h-[290px] sm:h-[340px] w-full rounded-2xl bg-[#ffe09e] overflow-hidden select-none p-3 sm:p-5">
            {/* Back Window: Monthly Content Calendar */}
            <div className="w-[88%] sm:w-[86%] bg-white rounded-xl shadow-[0_12px_32px_rgba(22,38,51,0.12)] border border-black/5 p-3 sm:p-3.5 h-[242px] sm:h-[275px] mt-1.5 sm:mt-2 space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#e9f0f5]">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162633]">
                        <CalendarDaysIcon className="size-3.5 text-[#0f6896]" />
                        December 2026
                    </div>
                    <div className="inline-flex items-center gap-1 text-[9px] font-medium bg-[#f3f7fa] p-0.5 rounded-full">
                        <span className="px-2 py-0.5 rounded-full text-[#5e7180]">List</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#162633] text-white">Calendar</span>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {slots.map((s) => (
                        <div
                            key={s.day}
                            className={`rounded-lg border p-2 space-y-1.5 transition-all duration-500 ${
                                s.focused
                                    ? "bg-white border-[#8ce0ff] ring-2 ring-[#8ce0ff]/50 -translate-y-1 shadow-sm"
                                    : "bg-[#f3f7fa] border-[#e9f0f5]"
                            }`}
                        >
                            <div className="flex items-center justify-between text-[9px] font-semibold text-[#3d4e5c]">
                                <span>{s.day}</span>
                                {s.focused && <span className="size-1.5 rounded-full bg-[#0f6896] animate-pulse" />}
                            </div>
                            <img src={s.img} alt="" className="w-full h-16 sm:h-20 object-cover rounded-md" />
                            <span
                                key={`${s.day}-${s.label}`}
                                className={`inline-flex items-center gap-1 text-[8px] font-semibold px-1.5 py-0.5 rounded transition-colors duration-300 animate-stage-pop ${s.badge}`}
                            >
                                {s.pulsing && <span className="size-1.5 rounded-full bg-[#0f6896] animate-ping" />}
                                {s.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Foreground Floating Progress Pill Card */}
            <div className="animate-stage-float-alt flex items-center justify-between gap-2.5 sm:gap-3 absolute bottom-3 right-3 sm:bottom-4 sm:right-4 w-[184px] sm:w-[225px] bg-white rounded-xl shadow-[0_18px_40px_rgba(22,38,51,0.18)] border border-black/5 p-2.5 sm:p-3">
                <div>
                    <div className="text-[9px] uppercase tracking-wider font-semibold text-[#5e7180]">This Week</div>
                    <div
                        key={scheduledCount}
                        className="text-xs font-bold text-[#162633] tabular-nums animate-stage-pop"
                    >
                        {scheduledCount} posts scheduled
                    </div>
                    <div className="inline-flex items-center gap-1 text-[9px] text-[#116b52] font-medium mt-0.5">
                        <span className="size-1.5 rounded-full bg-[#116b52] animate-pulse" />
                        All 4 channels synced
                    </div>
                </div>
                <span
                    className={`size-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-500 ${
                        step === 2
                            ? "bg-[#d4f7ea] text-[#116b52] scale-110"
                            : "bg-[#8ce0ff] text-[#162633]"
                    }`}
                >
                    {step === 2 ? <CheckIcon className="size-4" /> : <PlusIcon className="size-4" />}
                </span>
            </div>
        </div>
    );
}

interface BentoCard {
    eyebrow: string;
    heading: string;
    description: string;
    cta: string;
    target: string;
    renderStage: () => React.ReactNode;
}

const BENTO_CARDS: BentoCard[] = [
    {
        eyebrow: "Publish",
        heading: "Write once. Land everywhere on time.",
        description:
            "Draft a post, pick your channels, and step away. PostRelay queues and publishes to X, LinkedIn, Instagram, and Facebook without you watching the clock.",
        cta: "Start scheduling",
        target: "/dashboard/create",
        renderStage: () => <PublishStage />,
    },
    {
        eyebrow: "AI Studio",
        heading: "Rough notes in, brand-ready posts out.",
        description:
            "Drop in a changelog, quick note, or half-formed thought. Turn it into platform-native copy, tags, and visuals that still sound like you.",
        cta: "Try AI Studio",
        target: "/dashboard/ai-studio?tab=history",
        renderStage: () => <AiStudioStage />,
    },
    {
        eyebrow: "Auto-Engage",
        heading: "Fast replies, even when you're offline.",
        description:
            "Catch pricing, link, and launch comments the moment they drop with keyword rules that answer in your real voice, not stiff scripts.",
        cta: "Explore AI rules",
        target: "/dashboard/ai-studio?tab=rules",
        renderStage: () => <AutoEngageStage />,
    },
    {
        eyebrow: "Calendar",
        heading: "See the whole month before it happens.",
        description:
            "Flip between queue and monthly calendar views to spot quiet weeks, adjust timing inline, or ship a post early in one click.",
        cta: "Open the calendar",
        target: "/dashboard/posts?view=calendar",
        renderStage: () => <CalendarStage />,
    },
];

function AudiencePreflightSpotlight({ destination }: { destination: string }) {
    const reducedMotion = useReducedMotion();
    const [fixed, setFixed] = useState(false);
    const [manualOverride, setManualOverride] = useState(false);

    useEffect(() => {
        if (reducedMotion || manualOverride) return;
        const interval = window.setInterval(() => {
            setFixed((prev) => !prev);
        }, 4400);
        return () => window.clearInterval(interval);
    }, [reducedMotion, manualOverride]);

    const handleSelect = (nextValue: boolean) => {
        setManualOverride(true);
        setFixed(nextValue);
    };

    const score = fixed ? 91 : 64;
    const personas = fixed
        ? [
              {
                  name: "Maya Chen",
                  role: "Skeptical Founder",
                  avatar: "/avatars/avatar-1.jpg",
                  status: "Would engage",
                  statusCls: "bg-[#d4f7ea] text-[#116b52]",
                  note: "Leading with the 18-minute metric makes it instantly credible.",
              },
              {
                  name: "Marcus Lewis",
                  role: "Busy Scroller",
                  avatar: "/avatars/avatar-2.jpg",
                  status: "Would read",
                  statusCls: "bg-[#edf6fb] text-[#0f6896]",
                  note: "Punchy opening line stopped my thumb right away.",
              },
              {
                  name: "Priya Desai",
                  role: "Target Buyer",
                  avatar: "/avatars/avatar-3.jpg",
                  status: "Would engage",
                  statusCls: "bg-[#d4f7ea] text-[#116b52]",
                  note: "Clear takeaway and obvious reason to try it this week.",
              },
              {
                  name: "Daniel Brooks",
                  role: "Industry Peer",
                  avatar: "/avatars/avatar-4.jpg",
                  status: "Would engage",
                  statusCls: "bg-[#d4f7ea] text-[#116b52]",
                  note: "Closing question actually makes me want to reply.",
              },
          ]
        : [
              {
                  name: "Maya Chen",
                  role: "Skeptical Founder",
                  avatar: "/avatars/avatar-1.jpg",
                  status: "Would read",
                  statusCls: "bg-[#edf6fb] text-[#0f6896]",
                  note: "Needs one specific number or result instead of vague claims.",
              },
              {
                  name: "Marcus Lewis",
                  role: "Busy Scroller",
                  avatar: "/avatars/avatar-2.jpg",
                  status: "Scrolled past",
                  statusCls: "bg-rose-50 text-rose-700",
                  note: "Opening line is too long for mobile feeds. Cut half of it.",
              },
              {
                  name: "Priya Desai",
                  role: "Target Buyer",
                  avatar: "/avatars/avatar-3.jpg",
                  status: "Would read",
                  statusCls: "bg-[#edf6fb] text-[#0f6896]",
                  note: "Idea is decent, though the benefit lands too late.",
              },
              {
                  name: "Daniel Brooks",
                  role: "Industry Peer",
                  avatar: "/avatars/avatar-4.jpg",
                  status: "Scrolled past",
                  statusCls: "bg-rose-50 text-rose-700",
                  note: "Reads like an announcement. Add a question to spark replies.",
              },
          ];

    return (
        <div className="mb-8 bg-[#fbfdfe] rounded-3xl p-4 sm:p-6 lg:p-8 shadow-raised border border-[#cde5f4]/80">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                {/* Left Editorial Pitch */}
                <div className="lg:col-span-5 space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#edf6fb] text-[#0f6896] text-xs font-semibold">
                        <SparklesIcon className="size-3.5" />
                        <span>Signature Feature · Audience Pre-Flight</span>
                    </div>
                    <h3 className="buffer-heading text-[length:var(--step-2)]">
                        Test every post before it goes live.
                    </h3>
                    <p className="text-[length:var(--step--1)] leading-[1.55] text-[#3d4e5c]">
                        Before you publish, PostRelay runs your draft past 4 realistic reader personas, scores your hook, clarity, and reply potential, flags weak lines, and rewrites them in one click.
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                            to={destination}
                            className="inline-flex items-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-sm font-semibold px-5 py-2.5 rounded-full transition-colors"
                        >
                            <span>Try Audience Pre-Flight</span>
                            <ArrowRightIcon className="size-4" />
                        </Link>
                        <button
                            type="button"
                            onClick={() => handleSelect(!fixed)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f6896] hover:text-[#162633] px-3.5 py-2 rounded-full border border-[#cde5f4] bg-white transition-colors"
                        >
                            <SparklesIcon className="size-3.5" />
                            <span>{fixed ? "View Original (64)" : "Preview 1-Click Fix (91)"}</span>
                        </button>
                    </div>
                </div>

                {/* Right Interactive Mini Panel */}
                <div className="lg:col-span-7 rounded-2xl bg-[#eaf6fd] p-3.5 sm:p-5 border border-[#d2eaf8]">
                    <div className="bg-white rounded-xl shadow-[0_14px_34px_-14px_rgba(22,38,51,0.16)] border border-[#e3eef5] p-4 space-y-3.5">
                        {/* Score Row + Interactive Toggle */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#eef3f7]">
                            <div className="flex items-center gap-3">
                                <div
                                    key={score}
                                    className={`size-12 rounded-2xl flex flex-col items-center justify-center font-bold tabular-nums transition-colors duration-300 animate-stage-pop ${
                                        fixed
                                            ? "bg-[#d4f7ea] text-[#116b52]"
                                            : "bg-amber-50 text-amber-700"
                                    }`}
                                >
                                    <span className="text-lg leading-none">{score}</span>
                                    <span className="text-[9px] font-medium opacity-75">/100</span>
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-[#162633]">
                                            {fixed ? "Ready to ship" : "Needs a sharper hook"}
                                        </span>
                                        {fixed && (
                                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#d4f7ea] text-[#116b52] animate-stage-pop">
                                                <TrendingUpIcon className="size-2.5" /> +27
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-[11px] text-[#5e7180]">
                                        {fixed
                                            ? "4 of 4 reader personas engaged after applying fixes"
                                            : "2 personas scrolled past your opening sentence"}
                                    </div>
                                </div>
                            </div>

                            <div className="inline-flex rounded-full bg-[#f3f7fa] border border-[#dce6ee] p-0.5 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() => handleSelect(false)}
                                    className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                                        !fixed ? "bg-white text-[#162633] shadow-2xs" : "text-[#5e7180]"
                                    }`}
                                >
                                    Draft (64)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSelect(true)}
                                    className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                                        fixed ? "bg-[#162633] text-white" : "text-[#5e7180]"
                                    }`}
                                >
                                    Fixed (91)
                                </button>
                            </div>
                        </div>

                        {/* 4 Persona Reactions */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {personas.map((p, idx) => (
                                <div
                                    key={`${p.name}-${fixed ? "fixed" : "draft"}`}
                                    style={{ animationDelay: `${idx * 45}ms` }}
                                    className="rounded-xl bg-[#f7fafc] border border-[#e6eff5] p-3 space-y-1.5 animate-stage-pop"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <img
                                                src={p.avatar}
                                                alt={p.name}
                                                loading="lazy"
                                                className="size-6 rounded-full object-cover shrink-0"
                                            />
                                            <span className="text-[11px] font-semibold text-[#162633] truncate">
                                                {p.role}
                                            </span>
                                        </div>
                                        <span
                                            className={`text-[9.5px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${p.statusCls}`}
                                        >
                                            {p.status}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-[#3d4e5c] leading-snug">&ldquo;{p.note}&rdquo;</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function Features() {
    const { user } = useAuth();
    const preflightDestination = user ? "/dashboard/create" : `/login?next=${encodeURIComponent("/dashboard/create")}`;

    return (
        <section id="features" className="py-16 sm:py-20 lg:py-24 bg-[#f3f7fa]">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
                <div className="text-center mb-10 sm:mb-12 lg:mb-14">
                    <div className="mb-3 buffer-eyebrow text-[#5e7180]">
                        The workspace
                    </div>
                    <h2 className="buffer-heading text-[length:var(--step-3)]">
                        Test before you post. Schedule without the noise.
                    </h2>
                </div>

                {/* Flagship Signature Feature Spotlight */}
                <AudiencePreflightSpotlight destination={preflightDestination} />

                {/* Buffer-style 2x2 Bento Visual Showcase Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {BENTO_CARDS.map((card) => {
                        const destination = user
                            ? card.target
                            : `/login?next=${encodeURIComponent(card.target)}`;
                        return (
                            <div
                                key={card.eyebrow}
                                className="bg-[#fbfdfe] rounded-3xl p-3 sm:p-4 shadow-raised flex flex-col"
                            >
                                {/* Top Layered Pastel Visual Stage */}
                                {card.renderStage()}

                                {/* Bottom Editorial Copy */}
                                <div className="px-2 sm:px-3 pt-5 pb-3 flex-1 flex flex-col gap-2.5">
                                    <div className="buffer-eyebrow text-[#0f6896] text-[13px]">{card.eyebrow}</div>
                                    <h3 className="buffer-heading text-[length:var(--step-1)]">{card.heading}</h3>
                                    <p className="text-[length:var(--step--1)] leading-[1.5] text-[#3d4e5c] flex-1">
                                        {card.description}
                                    </p>
                                    <div className="pt-2">
                                        <Link
                                            to={destination}
                                            className="inline-flex items-center gap-1.5 text-[length:var(--step--1)] font-medium text-[#162633] hover:text-[#0f6896] transition-colors group"
                                        >
                                            <span>{card.cta}</span>
                                            <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
