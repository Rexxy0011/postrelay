import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircleIcon,
    ArrowRightIcon,
    CheckCircle2Icon,
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    MailIcon,
    PlayIcon,
    SparklesIcon,
    User2Icon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function GoogleLogo({ className = "size-4.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
            <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
            />
            <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
            />
            <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
        </svg>
    );
}

function resolveSafeNext(raw: string | null, fallback = "/dashboard"): string {
    if (!raw || (!raw.startsWith("/dashboard") && !raw.startsWith("/checkout"))) return fallback;
    return raw;
}

const PLAN_SUMMARY: Record<
    "starter" | "pro" | "agency",
    {
        name: string;
        monthly: string;
        yearly: string;
        perks: string;
    }
> = {
    starter: {
        name: "Starter",
        monthly: "Free",
        yearly: "Free",
        perks: "3 social channels, 15 scheduled posts/mo, and 25 AI credits/mo.",
    },
    pro: {
        name: "Pro",
        monthly: "$12/mo",
        yearly: "$9/mo (billed yearly)",
        perks: "Unlimited channels, 200 AI credits/mo, Audience Pre-Flight, and 1-to-Many Remix.",
    },
    agency: {
        name: "Studio",
        monthly: "$39/mo",
        yearly: "$29/mo (billed yearly)",
        perks: "Unlimited channels, 5 team seats, 2,000 AI credits/mo, and priority publishing.",
    },
};

export default function Login() {
    const { user, login, register, loginWithGoogle, sendPasswordReset, loginDemo } = useAuth();
    const [searchParams] = useSearchParams();
    const initialEmail = searchParams.get("email") || "";
    const rawPlan = searchParams.get("plan");
    const normalizedPlan = rawPlan === "studio" ? "agency" : rawPlan;
    const selectedPlan: "starter" | "pro" | "agency" | null =
        normalizedPlan === "pro" || normalizedPlan === "agency" || normalizedPlan === "starter"
            ? normalizedPlan
            : null;
    const selectedCycle: "monthly" | "yearly" = searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
    const initialModeSignup =
        searchParams.get("mode") === "signup" || Boolean(initialEmail) || Boolean(selectedPlan);
    const defaultNextPath =
        selectedPlan === "pro" || selectedPlan === "agency"
            ? `/checkout?plan=${selectedPlan}&cycle=${selectedCycle}`
            : "/dashboard";
    const nextPath = resolveSafeNext(searchParams.get("next"), defaultNextPath);
    const planMeta = selectedPlan ? PLAN_SUMMARY[selectedPlan] : null;
    const isPaidPlanSelected = selectedPlan === "pro" || selectedPlan === "agency";

    const [loginState, setLoginState] = useState(!initialModeSignup);
    const [name, setName] = useState("");
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [demoLoading, setDemoLoading] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);
    const navigate = useNavigate();

    if (user) {
        return <Navigate to={nextPath} replace />;
    }

    const busy = loading || googleLoading || demoLoading || resetLoading;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfo(null);
        setLoading(true);
        try {
            if (loginState) {
                await login(email, password);
                toast.success("Welcome back to PostRelay.");
            } else {
                await register(name, email, password);
                toast.success(
                    isPaidPlanSelected
                        ? "Account created. Continuing to checkout."
                        : "Account created. Welcome to PostRelay."
                );
            }
            navigate(nextPath, { replace: true });
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Authentication failed";
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        setError(null);
        setInfo(null);
        setGoogleLoading(true);
        try {
            await loginWithGoogle();
            toast.success("Signed in with Google.");
            navigate(nextPath, { replace: true });
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Google sign-in failed";
            setError(msg);
            toast.error(msg);
        } finally {
            setGoogleLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        setError(null);
        setInfo(null);
        setResetLoading(true);
        try {
            await sendPasswordReset(email);
            const msg = `Password reset link sent to ${email.trim()}. Check your inbox.`;
            setInfo(msg);
            toast.success("Password reset email sent.");
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not send password reset email";
            setError(msg);
            toast.error(msg);
        } finally {
            setResetLoading(false);
        }
    };

    const handleDemo = async () => {
        setError(null);
        setInfo(null);
        setDemoLoading(true);
        try {
            await loginDemo();
            toast.success("Demo workspace loaded.");
            navigate(nextPath, { replace: true });
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not load demo workspace";
            setError(msg);
            toast.error(msg);
        } finally {
            setDemoLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f3f7fa] flex items-center justify-center p-4">
            <div className="relative w-full max-w-md">
                <div className="bg-[#fbfdfe] rounded-3xl shadow-raised border border-[#dce6ee]/80 p-7 sm:p-8">
                    <div className="flex flex-col items-center mb-6">
                        <Link to="/" className="flex items-center">
                            <img src="/logo-full.png?v=4" alt="PostRelay" className="h-14 sm:h-15 w-auto object-contain" />
                        </Link>
                        <p className="text-[#5e7180] text-sm mt-1.5">
                            {loginState ? "Sign in to your workspace" : "Create your PostRelay workspace"}
                        </p>
                    </div>

                    {planMeta && (
                        <div className="mb-5 rounded-2xl bg-[#f3f7fa] border border-[#cde5f4] px-4 py-3 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162633]">
                                    <SparklesIcon className="size-3.5 text-[#0f6896]" />
                                    PostRelay {planMeta.name}
                                </span>
                                <span className="text-[11px] font-semibold text-[#0f6896] tabular-nums">
                                    {selectedCycle === "yearly" ? planMeta.yearly : planMeta.monthly}
                                </span>
                            </div>
                            <p className="text-[11px] text-[#5e7180] leading-relaxed">{planMeta.perks}</p>
                            {isPaidPlanSelected && (
                                <p className="text-[11px] text-[#0f6896] font-medium pt-0.5">
                                    Checkout opens right after account setup, then redirects to your dashboard.
                                </p>
                            )}
                        </div>
                    )}

                    {error && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {info && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#edf6fb] border border-[#b9e1f4] px-3.5 py-2.5 text-xs text-[#162633]">
                            <CheckCircle2Icon className="size-4 text-[#0f6896] shrink-0 mt-0.5" />
                            <span>{info}</span>
                        </div>
                    )}

                    {/* Primary Firebase Google Sign-In */}
                    <button
                        type="button"
                        onClick={() => void handleGoogle()}
                        disabled={busy}
                        className="w-full py-2.5 px-4 bg-white hover:bg-[#f3f7fa] text-[#162633] border border-[#d4e1eb] rounded-full text-sm font-medium transition-colors disabled:opacity-60 flex items-center justify-center gap-2.5 shadow-xs"
                    >
                        <GoogleLogo className="size-4.5 shrink-0" />
                        <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
                    </button>

                    <div className="relative my-5">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-[#e2ebf1]" />
                        </div>
                        <div className="relative flex justify-center text-xs">
                            <span className="bg-[#fbfdfe] px-3 text-[#5e7180]">or continue with email</span>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4 text-sm">
                        {!loginState && (
                            <div>
                                <label className="block mb-1.5 text-[#162633] font-medium">Name</label>
                                <div className="relative">
                                    <User2Icon className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e7180]" />
                                    <input
                                        type="text"
                                        required
                                        minLength={2}
                                        placeholder="Enter your name"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white outline-[#0f6896] border border-[#d9e4ec] rounded-full text-[#162633]"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}
                        <div>
                            <label className="block mb-1.5 text-[#162633] font-medium">Email</label>
                            <div className="relative">
                                <MailIcon className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e7180]" />
                                <input
                                    type="email"
                                    required
                                    placeholder="you@company.com"
                                    className="w-full pl-10 pr-4 py-2.5 bg-white outline-[#0f6896] border border-[#d9e4ec] rounded-full text-[#162633]"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                        </div>
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[#162633] font-medium">Password</label>
                                {loginState && (
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleForgotPassword()}
                                        className="text-xs text-[#0f6896] hover:underline disabled:opacity-50"
                                    >
                                        {resetLoading ? "Sending..." : "Forgot password?"}
                                    </button>
                                )}
                            </div>
                            <div className="relative">
                                <LockIcon className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e7180]" />
                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    minLength={6}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-11 py-2.5 bg-white outline-[#0f6896] border border-[#d9e4ec] rounded-full text-[#162633]"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#5e7180] hover:text-[#162633] transition-colors"
                                >
                                    {showPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={busy}
                            className="w-full py-2.5 px-4 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] font-semibold rounded-full text-sm transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                loginState ? "Signing in..." : "Creating account..."
                            ) : (
                                <>
                                    {loginState ? "Sign In" : "Create Account"} <ArrowRightIcon className="size-4" />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-4 pt-4 border-t border-[#e9f0f5]">
                        <button
                            type="button"
                            onClick={() => void handleDemo()}
                            disabled={busy}
                            className="w-full py-2.5 px-4 bg-[#edfaff] hover:bg-[#d5f3ff] text-[#0f6896] border border-[#c7ecfc] rounded-full text-xs font-medium transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            <PlayIcon className="size-3.5" />
                            {demoLoading ? "Loading demo workspace..." : "Try Demo Workspace (no account needed)"}
                        </button>
                    </div>

                    <div className="mt-5 text-center text-sm text-[#5e7180]">
                        {loginState ? (
                            <>
                                Don&apos;t have an account?{" "}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setError(null);
                                        setInfo(null);
                                        setLoginState(false);
                                    }}
                                    className="text-[#0f6896] hover:underline font-medium"
                                >
                                    Create one free
                                </button>
                            </>
                        ) : (
                            <>
                                Already have an account?{" "}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setError(null);
                                        setInfo(null);
                                        setLoginState(true);
                                    }}
                                    className="text-[#0f6896] hover:underline font-medium"
                                >
                                    Sign In
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
