import { useState } from "react";
import { ArrowRightIcon, ChevronDownIcon, SlidersHorizontalIcon, SparklesIcon } from "lucide-react";
import { SiInstagram, SiX } from "@icons-pack/react-simple-icons";

function MiniLinkedInIcon({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

type WorkflowFilter = "All" | "AI Studio" | "Scheduling" | "Calendar" | "Auto-Engage";

const FILTERS: WorkflowFilter[] = ["All", "AI Studio", "Scheduling", "Calendar", "Auto-Engage"];

interface StoryItem {
    id: string;
    name: string;
    role: string;
    company: string;
    avatar: string;
    workflow: Exclude<WorkflowFilter, "All">;
    statValue: string;
    statLabel: string;
    platform: "linkedin" | "x" | "instagram";
    quote: string;
    recipe: string[];
}

const STORIES: StoryItem[] = [
    {
        id: "sarah",
        name: "Sarah Kim",
        role: "Head of Content",
        company: "Looma",
        avatar: "/avatars/avatar-1.jpg",
        workflow: "AI Studio",
        statValue: "10 hrs",
        statLabel: "saved every week",
        platform: "linkedin",
        quote: "We used to burn Tuesday mornings rewriting the same product update four different ways. Now I paste release notes into AI Studio, tweak two lines, and the week is booked before coffee.",
        recipe: ["Release notes", "AI Studio tone", "LinkedIn & X queue"],
    },
    {
        id: "marcus",
        name: "Marcus Lewis",
        role: "Independent Maker",
        company: "@marcusbuilds",
        avatar: "/avatars/avatar-2.jpg",
        workflow: "Scheduling",
        statValue: "20 min",
        statLabel: "Monday batching",
        platform: "x",
        quote: "Consistency was always the hard part, not ideas. I sit down Monday at 8am, load six posts into PostRelay, and stop thinking about social media until Friday.",
        recipe: ["6 weekly drafts", "Time-slot queue", "Auto-publish Mon to Fri"],
    },
    {
        id: "priya",
        name: "Priya Desai",
        role: "Co-founder",
        company: "Kestrel Labs",
        avatar: "/avatars/avatar-3.jpg",
        workflow: "Calendar",
        statValue: "4 channels",
        statLabel: "one quiet calendar",
        platform: "linkedin",
        quote: "Every other scheduler felt like an enterprise control panel. PostRelay's monthly calendar gives me one clear glance at our entire launch week so nothing overlaps or slips.",
        recipe: ["Monthly view", "Inline edits", "4-channel sync"],
    },
    {
        id: "daniel",
        name: "Daniel Brooks",
        role: "Creative Partner",
        company: "Northstar Studio",
        avatar: "/avatars/avatar-4.jpg",
        workflow: "Auto-Engage",
        statValue: "< 5 sec",
        statLabel: "comment replies",
        platform: "instagram",
        quote: "Launch posts used to bury our inbox in the same five questions about pricing and links. Auto-Engage answers them cleanly in seconds while our team stays on client shoots.",
        recipe: ["Keyword triggers", "Brand voice rule", "Instant IG reply"],
    },
];

function PlatformIcon({ platform }: { platform: StoryItem["platform"] }) {
    if (platform === "x") return <SiX className="size-3.5 text-[#5e7180]" />;
    if (platform === "instagram") return <SiInstagram className="size-3.5 text-[#5e7180]" />;
    return <MiniLinkedInIcon className="size-3.5 text-[#5e7180]" />;
}

export default function Testimonials() {
    const [activeFilter, setActiveFilter] = useState<WorkflowFilter>("All");
    const [openRecipeId, setOpenRecipeId] = useState<string | null>("sarah");

    const handleFilterClick = (filter: WorkflowFilter) => {
        setActiveFilter(filter);
        if (filter !== "All") {
            const match = STORIES.find((s) => s.workflow === filter);
            if (match) setOpenRecipeId(match.id);
        }
    };

    return (
        <section id="testimonials" className="py-16 sm:py-20 lg:py-24 bg-[#e9f0f5]">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
                {/* Editorial Split Header: Left headline, Right segmented workflow switcher */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
                    <div className="max-w-xl">
                        <div className="buffer-eyebrow text-[#5e7180] mb-3">In the wild</div>
                        <h2 className="buffer-heading text-[length:var(--step-3)]">
                            What happens when posting stops being a chore.
                        </h2>
                    </div>

                    {/* Segmented Workflow Switcher */}
                    <div
                        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-[#fbfdfe] border border-[#d9e4ec] shadow-sm self-start lg:self-end"
                        role="tablist"
                        aria-label="Highlight stories by workflow"
                    >
                        {FILTERS.map((filter) => {
                            const isSelected = activeFilter === filter;
                            return (
                                <button
                                    key={filter}
                                    type="button"
                                    role="tab"
                                    aria-selected={isSelected}
                                    onClick={() => handleFilterClick(filter)}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                                        isSelected
                                            ? "bg-[#162633] text-white"
                                            : "text-[#3d4e5c] hover:text-[#162633] hover:bg-[#f3f7fa]"
                                    }`}
                                >
                                    {filter}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 4 Editorial Story Cards (2x2 Grid) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {STORIES.map((story) => {
                        const isHighlighted = activeFilter !== "All" && activeFilter === story.workflow;
                        const isDimmed = activeFilter !== "All" && activeFilter !== story.workflow;
                        const isRecipeOpen = openRecipeId === story.id;

                        return (
                            <article
                                key={story.id}
                                className={`bg-[#fbfdfe] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-300 border ${
                                    isHighlighted
                                        ? "border-[#0f6896] ring-1 ring-[#0f6896] shadow-[0_18px_40px_-14px_rgba(15,104,150,0.2)] -translate-y-0.5"
                                        : isDimmed
                                          ? "border-[#e2ebf1] opacity-50 hover:opacity-90 shadow-raised"
                                          : "border-[#e2ebf1] shadow-raised hover:border-[#c9dae6]"
                                }`}
                            >
                                {/* Top Row: Person identity with real portrait + Bold outcome stat */}
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-center gap-3.5 min-w-0">
                                        <img
                                            src={story.avatar}
                                            alt={story.name}
                                            loading="lazy"
                                            className="size-12 rounded-full object-cover ring-2 ring-[#e9f0f5] shrink-0"
                                        />
                                        <div className="min-w-0">
                                            <div className="text-sm font-semibold text-[#162633] truncate">
                                                {story.name}
                                            </div>
                                            <div className="text-xs text-[#5e7180] truncate">
                                                {story.role}, {story.company}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="text-right shrink-0">
                                        <div className="text-lg sm:text-xl font-bold tracking-tight text-[#162633] leading-none">
                                            {story.statValue}
                                        </div>
                                        <div className="text-[11px] text-[#5e7180] mt-1">{story.statLabel}</div>
                                    </div>
                                </div>

                                {/* Quote */}
                                <p className="text-[length:var(--step-0)] leading-[1.55] text-[#20374a]">
                                    &ldquo;{story.quote}&rdquo;
                                </p>

                                {/* Smart Interactive Footer: Workflow recipe toggle + platform mark */}
                                <div className="pt-4 border-t border-[#e9f0f5] space-y-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOpenRecipeId((prev) => (prev === story.id ? null : story.id))
                                            }
                                            className="inline-flex items-center gap-2 text-xs font-medium text-[#0f6896] hover:text-[#162633] transition-colors"
                                        >
                                            {story.workflow === "AI Studio" ? (
                                                <SparklesIcon className="size-3.5" />
                                            ) : (
                                                <SlidersHorizontalIcon className="size-3.5" />
                                            )}
                                            <span>{story.workflow} setup</span>
                                            <ChevronDownIcon
                                                className={`size-3.5 transition-transform duration-200 ${
                                                    isRecipeOpen ? "rotate-180" : ""
                                                }`}
                                            />
                                        </button>

                                        <span
                                            className="size-7 rounded-full bg-[#f3f7fa] border border-[#e2ebf1] flex items-center justify-center shrink-0"
                                            title={`Published on ${story.platform}`}
                                        >
                                            <PlatformIcon platform={story.platform} />
                                        </span>
                                    </div>

                                    {isRecipeOpen && (
                                        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#f3f7fa] border border-[#e2ebf1] px-3 py-2.5 text-[11px] font-medium text-[#20374a]">
                                            {story.recipe.map((step, idx) => (
                                                <span key={step} className="inline-flex items-center gap-1.5">
                                                    <span className="bg-white border border-[#d9e4ec] px-2 py-0.5 rounded-md">
                                                        {step}
                                                    </span>
                                                    {idx < story.recipe.length - 1 && (
                                                        <ArrowRightIcon className="size-3 text-[#8eb0c7]" />
                                                    )}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
