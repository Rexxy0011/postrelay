import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, LogOutIcon, MenuIcon, XIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const NAV_LINKS = [
    { href: "#features", label: "Features" },
    { href: "#how-it-works", label: "How it works" },
    { href: "#pricing", label: "Pricing" },
];

export default function Navbar() {
    const { user, logout } = useAuth();
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <nav className="sticky top-0 z-50 bg-[#faf8f5]/92 backdrop-blur-md">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between gap-2">
                <Link
                    to="/"
                    onClick={() => {
                        setMobileOpen(false);
                        scrollTo(0, 0);
                    }}
                    className="flex items-center shrink-0"
                >
                    <img src="/logo-full.png?v=4" alt="PostRelay" className="h-12 sm:h-14 md:h-15 w-auto object-contain" />
                </Link>

                {/* Desktop Nav Links */}
                <div className="hidden md:flex items-center gap-8 text-[length:var(--step-0)] leading-[1.4] font-normal text-[#162633]">
                    {NAV_LINKS.map((item) => (
                        <a key={item.href} href={item.href} className="hover:text-[#0f6896] transition-colors">
                            {item.label}
                        </a>
                    ))}
                </div>

                {/* Desktop Auth & CTAs */}
                <div className="hidden md:flex items-center gap-3">
                    {user ? (
                        <>
                            <button
                                type="button"
                                onClick={logout}
                                className="inline-flex items-center gap-1.5 text-[length:var(--step--1)] font-normal text-[#3d4e5c] border border-[#162633]/15 hover:bg-[#f3f7fa] hover:text-[#162633] px-4 py-2 rounded-full transition-colors whitespace-nowrap"
                            >
                                <LogOutIcon className="size-3.5" />
                                Sign out
                            </button>
                            <Link
                                to="/dashboard"
                                className="flex items-center gap-1.5 text-[length:var(--step-0)] leading-[1.4] font-medium bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] px-5 py-2.5 rounded-full transition-colors whitespace-nowrap"
                            >
                                Dashboard <ArrowRightIcon className="size-4" />
                            </Link>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="text-[length:var(--step-0)] leading-[1.4] font-normal text-[#162633] border border-[#162633]/20 hover:bg-[#f3f7fa] px-5 py-2 rounded-full transition-colors whitespace-nowrap"
                            >
                                Log in
                            </Link>
                            <Link
                                to="/login"
                                className="flex items-center gap-1.5 text-[length:var(--step-0)] leading-[1.4] font-medium bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] px-5 py-2.5 rounded-full transition-colors whitespace-nowrap"
                            >
                                Get started for free <ArrowRightIcon className="size-4" />
                            </Link>
                        </>
                    )}
                </div>

                {/* Mobile Auth CTA + Hamburger Menu Toggle */}
                <div className="flex md:hidden items-center gap-2">
                    {!user && (
                        <Link
                            to="/login"
                            onClick={() => setMobileOpen(false)}
                            className="text-xs sm:text-sm font-medium text-[#162633] border border-[#162633]/20 hover:bg-[#f3f7fa] px-3 py-2 rounded-full transition-colors whitespace-nowrap"
                        >
                            Log in
                        </Link>
                    )}
                    <Link
                        to={user ? "/dashboard" : "/login"}
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] px-3.5 py-2 rounded-full transition-colors whitespace-nowrap"
                    >
                        {user ? "Dashboard" : "Start free"}
                        <ArrowRightIcon className="size-3.5" />
                    </Link>
                    <button
                        type="button"
                        onClick={() => setMobileOpen((prev) => !prev)}
                        aria-label={mobileOpen ? "Close menu" : "Open menu"}
                        aria-expanded={mobileOpen}
                        className="p-2 rounded-full border border-[#162633]/15 bg-[#faf8f5] text-[#162633] hover:bg-[#f2eee7] transition-colors shrink-0"
                    >
                        {mobileOpen ? <XIcon className="size-5" /> : <MenuIcon className="size-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Dropdown Menu */}
            {mobileOpen && (
                <div className="md:hidden bg-[#faf8f5] border-y border-[#e7e2d9] shadow-lg px-5 py-5 space-y-4">
                    <div className="flex flex-col space-y-1">
                        {NAV_LINKS.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                className="px-3 py-2.5 rounded-xl text-base font-medium text-[#162633] hover:bg-[#f3f7fa] hover:text-[#0f6896] transition-colors"
                            >
                                {item.label}
                            </a>
                        ))}
                    </div>

                    <div className="pt-3 border-t border-[#e9f0f5] flex flex-col gap-2.5">
                        {user ? (
                            <>
                                <Link
                                    to="/dashboard"
                                    onClick={() => setMobileOpen(false)}
                                    className="w-full inline-flex items-center justify-center gap-2 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] font-medium py-3 rounded-full text-sm transition-colors"
                                >
                                    Go to Dashboard <ArrowRightIcon className="size-4" />
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        logout();
                                        setMobileOpen(false);
                                    }}
                                    className="w-full inline-flex items-center justify-center gap-2 border border-[#162633]/20 text-[#3d4e5c] hover:bg-[#f3f7fa] font-medium py-2.5 rounded-full text-sm transition-colors"
                                >
                                    <LogOutIcon className="size-4" />
                                    Sign out ({user.name.split(" ")[0]})
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    onClick={() => setMobileOpen(false)}
                                    className="w-full text-center border border-[#162633]/20 text-[#162633] hover:bg-[#f3f7fa] font-medium py-2.5 rounded-full text-sm transition-colors"
                                >
                                    Log in
                                </Link>
                                <Link
                                    to="/login"
                                    onClick={() => setMobileOpen(false)}
                                    className="w-full inline-flex items-center justify-center gap-2 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] font-medium py-3 rounded-full text-sm transition-colors"
                                >
                                    Get started for free <ArrowRightIcon className="size-4" />
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </nav>
    );
}
