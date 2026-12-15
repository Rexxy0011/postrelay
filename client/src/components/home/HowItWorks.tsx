import {
    CalendarCheck2Icon,
    CheckIcon,
    HashIcon,
    ImageIcon,
    Link2Icon,
    SparklesIcon,
    TypeIcon,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiX } from "@icons-pack/react-simple-icons";

function MiniLinkedIn({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

const steps = [
    {
        step: "01",
        title: "Plug in your channels",
        description:
            "Connect X, LinkedIn, Instagram, and Facebook in one pass and manage every profile from one place.",
        icon: Link2Icon,
        visual: (
            <div className="flex items-center -space-x-1.5">
                {[
                    { key: "x", label: "X", node: <SiX className="size-3.5 text-[#162633]" /> },
                    { key: "li", label: "LinkedIn", node: <MiniLinkedIn className="size-3.5 text-[#0f6896]" /> },
                    { key: "ig", label: "Instagram", node: <SiInstagram className="size-3.5 text-[#162633]" /> },
                    { key: "fb", label: "Facebook", node: <SiFacebook className="size-3.5 text-[#0f6896]" /> },
                ].map((item) => (
                    <span
                        key={item.key}
                        title={item.label}
                        className="size-8 rounded-full bg-[#fbfdfe] border border-[#d9e4ec] ring-2 ring-[#f3f7fa] flex items-center justify-center shadow-xs"
                    >
                        {item.node}
                    </span>
                ))}
            </div>
        ),
    },
    {
        step: "02",
        title: "Draft or let AI shape it",
        description:
            "Write from scratch or drop a rough note into AI Studio to generate captions, tags, and visuals in your voice.",
        icon: SparklesIcon,
        visual: (
            <div className="flex items-center gap-1.5">
                {[
                    { label: "Caption", icon: TypeIcon },
                    { label: "Tags", icon: HashIcon },
                    { label: "Visual", icon: ImageIcon },
                ].map((chip) => {
                    const ChipIcon = chip.icon;
                    return (
                        <span
                            key={chip.label}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3d4e5c] bg-[#fbfdfe] border border-[#d9e4ec] px-2.5 py-1 rounded-full"
                        >
                            <ChipIcon className="size-3 text-[#0f6896]" />
                            {chip.label}
                        </span>
                    );
                })}
            </div>
        ),
    },
    {
        step: "03",
        title: "Queue it and close the tab",
        description:
            "Pick your time slots once. PostRelay publishes on the dot and logs every delivery automatically.",
        icon: CalendarCheck2Icon,
        visual: (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162633] bg-[#edf6fb] border border-[#c8e7f6] px-3 py-1.5 rounded-full">
                <span className="size-4 rounded-full bg-[#0f6896] text-white flex items-center justify-center">
                    <CheckIcon className="size-2.5 stroke-[3]" />
                </span>
                Auto-publish active
            </span>
        ),
    },
];

export default function HowItWorks() {
    return (
        <section id="how-it-works" className="py-16 sm:py-20 lg:py-24 bg-[#fbfdfe]">
            <div className="max-w-4xl mx-auto px-5 sm:px-6 lg:px-8">
                <div className="text-center mb-10 sm:mb-12 lg:mb-14">
                    <div className="mb-3 buffer-eyebrow text-[#5e7180]">How it works</div>
                    <h2 className="buffer-heading text-[length:var(--step-3)]">
                        From blank page to booked calendar.
                    </h2>
                    <p className="mt-4 text-[length:var(--step-0)] leading-[1.45] text-[#3d4e5c] max-w-lg mx-auto">
                        Three quiet steps between a rough idea and a full week of published posts.
                    </p>
                </div>

                <div className="relative space-y-4">
                    {/* Subtle vertical rail connecting the 3 step icons on sm+ */}
                    <div
                        aria-hidden="true"
                        className="hidden sm:block absolute left-[43px] top-12 bottom-12 w-px bg-gradient-to-b from-[#cde7f5] via-[#cde7f5] to-transparent"
                    />

                    {steps.map((s) => {
                        const StepIcon = s.icon;
                        return (
                            <div
                                key={s.step}
                                className="group relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 p-5 sm:p-6 rounded-2xl bg-[#f3f7fa]/85 hover:bg-[#f3f7fa] border border-[#dce6ee] hover:border-[#bdd9ea] transition-all duration-200 hover:shadow-[0_12px_28px_-14px_rgba(15,104,150,0.16)]"
                            >
                                {/* Left React Icon Tile + Step Number Badge */}
                                <div className="relative z-10 shrink-0 flex items-center gap-3">
                                    <div className="size-12 rounded-2xl bg-[#fbfdfe] border border-[#d5e4ee] group-hover:border-[#8ce0ff] group-hover:bg-[#edfaff] flex items-center justify-center text-[#0f6896] shadow-xs transition-colors">
                                        <StepIcon className="size-5" />
                                    </div>
                                </div>

                                {/* Center Copy */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[11px] font-semibold tracking-wider text-[#0f6896]">
                                            STEP {s.step}
                                        </span>
                                    </div>
                                    <h3 className="buffer-heading text-[length:var(--step-1)] mb-1">
                                        {s.title}
                                    </h3>
                                    <p className="text-[length:var(--step--1)] leading-[1.5] text-[#3d4e5c]">
                                        {s.description}
                                    </p>
                                </div>

                                {/* Right Visual Cue */}
                                <div className="shrink-0 sm:pl-2">{s.visual}</div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
