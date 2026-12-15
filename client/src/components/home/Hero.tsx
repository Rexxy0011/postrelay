import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";
import BufferHeroBackground from "./BufferHeroBackground";
import HeroWorkspacePreview from "./HeroWorkspacePreview";

export default function Hero() {
    return (
        <section className="relative overflow-hidden bg-[#faf8f5]">
            {/* Buffer-style Hero Stage: symmetric warm grid + magnetic spring-physics icon tiles */}
            <div className="relative w-full min-h-[480px] sm:min-h-[540px] lg:min-h-[580px] flex items-center">
                <BufferHeroBackground />

                <div className="relative z-10 max-w-3xl mx-auto px-5 sm:px-6 lg:px-8 pt-20 pb-24 sm:py-20 lg:py-24 text-center">
                    {/* Headline: clean, compact 2-line display scale */}
                    <h1 className="buffer-heading text-[clamp(38px,4.8vw,64px)] font-medium">
                        Your social media,
                        <br />
                        <span className="text-[#0f6896]">on autopilot.</span>
                    </h1>

                    {/* Subheadline */}
                    <p className="mt-5 text-[clamp(17px,1.5vw,21px)] leading-[1.45] font-normal text-[#3d4e5c] max-w-xl mx-auto">
                        Schedule, write, and publish posts across every platform from one simple workspace.
                    </p>

                    {/* CTAs: Two clean pill buttons */}
                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <Link
                            to="/login"
                            className="bg-[#8ce0ff] text-[#162633] rounded-full font-medium hover:bg-[#64d2ff] hover:shadow-[0_8px_24px_rgba(140,224,255,0.45)] inline-flex items-center gap-2 text-[length:var(--step-0)] leading-[1.4] px-8 py-3.5 w-full sm:w-auto justify-center transition-all"
                        >
                            Get started for free <ArrowRightIcon className="size-4.5" />
                        </Link>
                        <a
                            href="#how-it-works"
                            className="bg-white/90 text-[#162633] border border-[#162633]/20 rounded-full font-normal hover:bg-[#f3efe8] hover:border-[#162633]/35 inline-flex items-center gap-2 text-[length:var(--step-0)] leading-[1.4] px-8 py-3.5 w-full sm:w-auto backdrop-blur justify-center transition-all"
                        >
                            See how it works
                        </a>
                    </div>
                </div>
            </div>

            {/* Modern Interactive Workspace Showcase */}
            <HeroWorkspacePreview />
        </section>
    );
}
