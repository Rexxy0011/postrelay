import { useState } from "react";
import toast from "react-hot-toast";
import { ArrowRightIcon, CheckCircle2Icon } from "lucide-react";
import { api } from "@/services/api";
import { sendNewsletterWeb3Forms } from "@/config/web3forms";

interface FloatingAvatar {
    src: string;
    alt: string;
    bg: string;
    positionClass: string;
    sizeClass: string;
}

const FLOATING_AVATARS: FloatingAvatar[] = [
    // Top-left & mid-left (scattered across top zone on mobile, left flank on md+)
    {
        src: "/avatars/avatar-7.jpg",
        alt: "Creator community member",
        bg: "bg-[#f8d7e1]",
        positionClass: "top-5 left-[5%] md:top-[24%] md:left-[3.5%] lg:left-[5%]",
        sizeClass: "size-10 sm:size-11 md:size-13 lg:size-15",
    },
    {
        src: "/avatars/avatar-6.jpg",
        alt: "Creator community member",
        bg: "bg-[#d5f0ff]",
        positionClass: "top-3 left-[28%] md:top-[10%] md:left-[14%] lg:left-[16%]",
        sizeClass: "size-11 sm:size-12 md:size-15 lg:size-[70px]",
    },
    {
        src: "/avatars/avatar-4.jpg",
        alt: "Daniel Brooks",
        bg: "bg-[#ffefc2]",
        positionClass: "top-4 right-[27%] md:top-[10%] md:right-[14%] lg:right-[16%]",
        sizeClass: "size-10 sm:size-11 md:size-14 lg:size-16",
    },
    {
        src: "/avatars/avatar-3.jpg",
        alt: "Priya Desai",
        bg: "bg-[#d5f3ff]",
        positionClass: "top-7 right-[5%] md:top-[25%] md:right-[3.5%] lg:right-[5%]",
        sizeClass: "size-9 sm:size-10 md:size-12 lg:size-13",
    },

    // Bottom zone on mobile, lower flanks on md+
    {
        src: "/avatars/avatar-1.jpg",
        alt: "Sarah Kim",
        bg: "bg-[#eef2f5]",
        positionClass: "bottom-7 left-[5%] md:bottom-auto md:top-[55%] md:left-[8.5%] lg:left-[11%]",
        sizeClass: "size-9 sm:size-10 md:size-12 lg:size-14",
    },
    {
        src: "/avatars/avatar-2.jpg",
        alt: "Marcus Lewis",
        bg: "bg-[#ece8e1]",
        positionClass: "bottom-3.5 left-[28%] md:bottom-[9%] md:left-[18%] lg:left-[21%]",
        sizeClass: "size-11 sm:size-12 md:size-14 lg:size-16",
    },
    {
        src: "/avatars/avatar-5.jpg",
        alt: "Creator community member",
        bg: "bg-[#edf1f4]",
        positionClass: "bottom-6 right-[27%] md:bottom-auto md:top-[53%] md:right-[8%] lg:right-[10%]",
        sizeClass: "size-10 sm:size-11 md:size-12 lg:size-14",
    },
    {
        src: "/avatars/avatar-8.jpg",
        alt: "Creator community member",
        bg: "bg-[#ffe9a8]",
        positionClass: "bottom-4 right-[5%] md:bottom-[9%] md:right-[16%] lg:right-[18%]",
        sizeClass: "size-11 sm:size-12 md:size-15 lg:size-[70px]",
    },
];

export default function CTA() {
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const handleSubscribe = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleaned = email.trim().toLowerCase();
        if (!cleaned) return;

        setSubmitting(true);
        setStatusMsg(null);
        try {
            const dbRes = await api.subscribeNewsletter({ email: cleaned, source: "cta_newsletter" });
            let web3Sent = false;
            try {
                const w3Res = await sendNewsletterWeb3Forms({ email: cleaned, source: "PostRelay CTA Newsletter" });
                web3Sent = w3Res.delivered;
            } catch (w3Err) {
                console.warn("[Web3Forms] Delivery skipped:", w3Err instanceof Error ? w3Err.message : w3Err);
            }

            setEmail("");
            const successText = dbRes.alreadySubscribed
                ? "You are already subscribed to the PostRelay newsletter."
                : web3Sent
                  ? "Subscribed! You are on the list for weekly playbooks."
                  : "Subscribed! You are on the list for weekly updates.";
            setStatusMsg({
                type: "success",
                text: successText,
            });
            toast.success(successText);
        } catch (err) {
            const errText = err instanceof Error ? err.message : "Could not subscribe right now. Please try again.";
            setStatusMsg({
                type: "error",
                text: errText,
            });
            toast.error(errText);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section id="newsletter" className="py-16 sm:py-20 lg:py-24 bg-[#faf8f5]">
            <div className="max-w-6xl mx-auto px-5 sm:px-6 lg:px-8">
                <div className="relative overflow-hidden rounded-3xl bg-white shadow-[0_22px_60px_-24px_rgba(22,38,51,0.14),0_0_0_1px_rgba(22,38,51,0.05)] px-5 pt-24 pb-24 sm:px-8 sm:pt-28 sm:pb-28 md:py-20 lg:py-24">
                    {/* Scattered Floating Circular Portraits (Visible across Mobile, Tablet, and Desktop) */}
                    <div aria-hidden="true" className="pointer-events-none">
                        {FLOATING_AVATARS.map((item) => (
                            <div
                                key={item.src}
                                className={`absolute ${item.positionClass} ${item.sizeClass} ${item.bg} rounded-full overflow-hidden ring-2 ring-white shadow-[0_10px_24px_-8px_rgba(22,38,51,0.18)]`}
                            >
                                <img
                                    src={item.src}
                                    alt={item.alt}
                                    loading="lazy"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        ))}
                    </div>

                    {/* Centered Newsletter Signup Content */}
                    <div className="relative z-10 max-w-md mx-auto text-center flex flex-col items-center">
                        <h2 className="buffer-heading text-[clamp(28px,3.4vw,42px)] font-semibold tracking-tight text-[#162633]">
                            Get weekly social playbooks.
                        </h2>
                        <p className="mt-3 text-sm sm:text-base text-[#5e7180] leading-relaxed max-w-sm">
                            One short email a week with creator workflows, templates, and PostRelay updates.
                        </p>

                        <form
                            onSubmit={handleSubscribe}
                            className="mt-7 w-full max-w-[400px] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                        >
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter your email"
                                aria-label="Email address for newsletter"
                                className="flex-1 rounded-full bg-[#f4f7fa] border border-[#dce6ee] focus:border-[#0f6896] focus:bg-white px-5 py-3 text-sm text-[#162633] placeholder:text-[#7c92a2] outline-none transition-colors"
                            />
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex items-center justify-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] font-semibold text-sm px-6 py-3 rounded-full hover:shadow-[0_8px_24px_rgba(140,224,255,0.45)] transition-all whitespace-nowrap disabled:opacity-60"
                            >
                                <span>{submitting ? "Joining..." : "Subscribe"}</span>
                                <ArrowRightIcon className="size-4" />
                            </button>
                        </form>

                        {statusMsg && (
                            <div
                                className={`mt-3.5 inline-flex items-center gap-1.5 text-xs font-medium ${
                                    statusMsg.type === "success" ? "text-[#116b52]" : "text-rose-600"
                                }`}
                            >
                                {statusMsg.type === "success" && <CheckCircle2Icon className="size-3.5 shrink-0" />}
                                <span>{statusMsg.text}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
