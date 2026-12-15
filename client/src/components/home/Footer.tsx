import { Link } from "react-router-dom";
import { SiInstagram, SiX } from "@icons-pack/react-simple-icons";

function MiniLinkedIn({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

const FOOTER_COLUMNS: Array<{
    title: string;
    links: Array<{ label: string; href: string; isRoute?: boolean }>;
}> = [
    {
        title: "Product",
        links: [
            { label: "Features", href: "#features" },
            { label: "How it works", href: "#how-it-works" },
            { label: "Pricing", href: "#pricing" },
            { label: "Dashboard", href: "/login", isRoute: true },
        ],
    },
    {
        title: "Company",
        links: [
            { label: "Stories", href: "#testimonials" },
            { label: "Support", href: "#support" },
            { label: "Newsletter", href: "#newsletter" },
            { label: "Contact", href: "#support" },
        ],
    },
    {
        title: "Legal",
        links: [
            { label: "Privacy", href: "#pricing" },
            { label: "Terms", href: "#pricing" },
            { label: "Security", href: "#support" },
            { label: "Cookies", href: "#pricing" },
        ],
    },
];

export default function Footer() {
    return (
        <footer className="bg-[#162633] text-white">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 py-14 sm:py-16">
                {/* Main Footer Grid: Brand top on mobile / left on desktop, 3 organized columns side-by-side */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pb-10 sm:pb-14">
                    {/* Brand Column */}
                    <div className="lg:col-span-5 space-y-4">
                        <Link to="/" onClick={() => scrollTo(0, 0)} className="inline-flex items-center">
                            <img
                                src="/logo-full-light.png?v=4"
                                alt="PostRelay"
                                className="h-13 sm:h-14 w-auto object-contain"
                            />
                        </Link>
                        <p className="text-sm text-[#b9cedc] leading-[1.55] max-w-sm">
                            Calm social media automation for creators and teams. Write once, adapt per channel, and publish on schedule.
                        </p>
                        <div className="flex items-center gap-2.5 pt-1">
                            {[
                                { label: "X / Twitter", icon: <SiX className="size-3.5" /> },
                                { label: "LinkedIn", icon: <MiniLinkedIn className="size-3.5" /> },
                                { label: "Instagram", icon: <SiInstagram className="size-3.5" /> },
                            ].map((s) => (
                                <Link
                                    key={s.label}
                                    to="/login"
                                    aria-label={s.label}
                                    className="size-8 rounded-full bg-white/[0.06] border border-white/10 hover:border-[#8ce0ff]/50 hover:text-[#8ce0ff] text-[#c3d5e2] flex items-center justify-center transition-colors"
                                >
                                    {s.icon}
                                </Link>
                            ))}
                        </div>
                    </div>

                    {/* Organized 3-Column Link Grid (clean 3-across even on mobile!) */}
                    <div className="lg:col-span-7 grid grid-cols-3 gap-4 sm:gap-8 pt-6 lg:pt-2 border-t border-white/10 lg:border-t-0">
                        {FOOTER_COLUMNS.map((col) => (
                            <div key={col.title} className="min-w-0">
                                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] mb-3.5 text-[#8ce0ff]">
                                    {col.title}
                                </div>
                                <ul className="space-y-2.5">
                                    {col.links.map((item) => (
                                        <li key={item.label}>
                                            {item.isRoute ? (
                                                <Link
                                                    to={item.href}
                                                    className="text-xs sm:text-sm text-white/80 hover:text-[#8ce0ff] transition-colors"
                                                >
                                                    {item.label}
                                                </Link>
                                            ) : (
                                                <a
                                                    href={item.href}
                                                    className="text-xs sm:text-sm text-white/80 hover:text-[#8ce0ff] transition-colors"
                                                >
                                                    {item.label}
                                                </a>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom Bar: Consistent alignment on mobile and desktop */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-white/12">
                    <p className="text-xs text-[#8ea8bc]">
                        © {new Date().getFullYear()} PostRelay. All rights reserved.
                    </p>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                        <a href="#pricing" className="text-[#b9cedc] hover:text-[#8ce0ff] transition-colors">
                            Privacy Policy
                        </a>
                        <a href="#pricing" className="text-[#b9cedc] hover:text-[#8ce0ff] transition-colors">
                            Terms of Service
                        </a>
                        <Link to="/login" className="font-medium text-[#8ce0ff] hover:text-white transition-colors">
                            Log in
                        </Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
