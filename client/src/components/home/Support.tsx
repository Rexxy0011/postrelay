import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";

export default function Support() {
    return (
        <section id="support" className="py-16 sm:py-20 lg:py-24 bg-[#fbfdfe]">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                    {/* Left Copy Column */}
                    <div className="lg:col-span-6 space-y-6">
                        <div className="space-y-4">
                            <div className="buffer-eyebrow text-[#5e7180]">Customer Support</div>
                            <h2 className="buffer-heading text-[length:var(--step-3)]">
                                Real people, always in your corner
                            </h2>
                            <p className="text-[length:var(--step-0)] leading-[1.5] text-[#3d4e5c]">
                                Our distributed team works across time zones so whenever a question comes up, a real person is close by. Whether you&apos;re linking your first account, troubleshooting a schedule, or sharing an idea, you&apos;ll talk directly to a teammate who cares.
                            </p>
                        </div>

                        {/* Soft Glacier primary + outlined secondary pill buttons */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Link
                                to="/login"
                                className="inline-flex items-center justify-center bg-[#d5f3ff] hover:bg-[#8ce0ff] text-[#162633] border border-[#162633]/15 font-medium text-[length:var(--step--1)] px-6 py-2.5 rounded-full transition-colors"
                            >
                                Visit the Help Center
                            </Link>
                            <Link
                                to="/login"
                                className="inline-flex items-center justify-center bg-transparent hover:bg-[#f3f7fa] text-[#162633] border border-[#162633]/25 font-normal text-[length:var(--step--1)] px-6 py-2.5 rounded-full transition-colors"
                            >
                                Join Community
                            </Link>
                        </div>

                        <div className="space-y-3 pt-2">
                            <p className="text-[length:var(--step--1)] leading-[1.5] text-[#5e7180]">
                                Everyone at PostRelay stays close to our creators, so when you reach out, you might hear directly from the designers or engineers who built the feature.
                            </p>
                            <Link
                                to="/login"
                                className="inline-flex items-center gap-1.5 text-[length:var(--step--1)] font-medium text-[#3d4e5c] hover:text-[#0f6896] transition-colors group"
                            >
                                <span className="underline underline-offset-4 decoration-[#3d4e5c]/50 group-hover:decoration-[#0f6896]">
                                    Learn more about our global team
                                </span>
                                <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                        </div>
                    </div>

                    {/* Right Team Photo Column */}
                    <div className="lg:col-span-6">
                        <div className="rounded-3xl overflow-hidden shadow-raised border border-[#d9e4ec]/80 bg-[#f3f7fa]">
                            <img
                                src="/team-support.jpg"
                                alt="The distributed PostRelay team smiling together outdoors"
                                className="w-full aspect-[4/3] object-cover"
                                loading="lazy"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
