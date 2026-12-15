import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircleIcon,
    ArrowRightIcon,
    CalendarClockIcon,
    CheckIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    HashIcon,
    ImagePlusIcon,
    LayersIcon,
    LockIcon,
    PlusIcon,
    Repeat2Icon,
    SaveIcon,
    SendIcon,
    SparklesIcon,
    Trash2Icon,
    XIcon,
} from "lucide-react";
import { PLATFORMS } from "@/config/platforms";
import { isPaidPlan } from "@/config/plans";
import { api, type AudiencePreflightReport, type PlatformId, type SocialAccount } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { PlatformBadge } from "@/components/ui/PlatformBadge";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AudienceFocusGroup } from "@/components/dashboard/AudienceFocusGroup";

const TONES = ["Professional", "Creative", "Funny", "Minimalist", "Excited"] as const;
const MAX_IMAGES = 10;

function defaultScheduleDateTime(): string {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CreatePost() {
    const { user, setUser } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const prefill =
        (location.state as { content?: string; mediaUrl?: string | null; mediaUrls?: string[] } | null) || null;

    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>(["linkedin", "twitter"]);
    const [content, setContent] = useState(prefill?.content || "");
    const [mediaUrls, setMediaUrls] = useState<string[]>(() => {
        if (prefill?.mediaUrls && prefill.mediaUrls.length > 0) {
            return prefill.mediaUrls.slice(0, MAX_IMAGES);
        }
        return prefill?.mediaUrl ? [prefill.mediaUrl] : [];
    });
    const [previewSlide, setPreviewSlide] = useState(0);
    const [scheduledAt, setScheduledAt] = useState(defaultScheduleDateTime());

    const [aiPrompt, setAiPrompt] = useState("");
    const [aiTone, setAiTone] = useState<string>("Professional");
    const [includeImage, setIncludeImage] = useState(false);
    const [remixModeToggle, setRemixModeToggle] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [remixDrafts, setRemixDrafts] = useState<Partial<Record<PlatformId, string>>>({});
    const [isEvergreen, setIsEvergreen] = useState(false);
    const [recycleIntervalDays, setRecycleIntervalDays] = useState(14);
    const [suggestingTags, setSuggestingTags] = useState(false);
    const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
    const [preflightReport, setPreflightReport] = useState<AudiencePreflightReport | null>(null);
    const [preflightPrevScore, setPreflightPrevScore] = useState<number | null>(null);
    const [preflightLoading, setPreflightLoading] = useState(false);

    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState<"draft" | "schedule" | "publish_now" | null>(null);
    const [previewTab, setPreviewTab] = useState<PlatformId>("linkedin");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        api.getAccounts()
            .then(({ accounts: list }) => {
                if (!active) return;
                setAccounts(list);
                const connected = Array.from(
                    new Set(list.filter((a) => a.status === "connected").map((a) => a.platform))
                );
                if (connected.length > 0) {
                    setSelectedPlatforms(connected.slice(0, 2));
                    setPreviewTab(connected[0]);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    const connectedSet = new Set(accounts.filter((a) => a.status === "connected").map((a) => a.platform));
    const paid = isPaidPlan(user?.plan);
    const hasRemixMode = paid && selectedPlatforms.some((p) => Boolean(remixDrafts[p]));
    const activeSlide = mediaUrls.length > 0 ? Math.min(previewSlide, mediaUrls.length - 1) : 0;

    const togglePlatform = (id: PlatformId) => {
        setSelectedPlatforms((prev) => {
            const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
            if (next.length > 0 && !next.includes(previewTab)) {
                setPreviewTab(next[0]);
            }
            return next;
        });
    };

    const handlePrimaryGenerate = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!aiPrompt.trim()) {
            const msg = "Share a quick idea or topic above first.";
            setError(msg);
            toast.error(msg);
            return;
        }
        setError(null);
        setGenerating(true);

        try {
            if (paid && remixModeToggle) {
                const targetPlatforms =
                    selectedPlatforms.length > 0 ? selectedPlatforms : (["linkedin", "twitter", "instagram"] as PlatformId[]);
                const res = await api.remixPost({
                    prompt: aiPrompt,
                    tone: aiTone,
                    platforms: targetPlatforms,
                });
                const nextMap: Partial<Record<PlatformId, string>> = {};
                for (const v of res.variants) {
                    nextMap[v.platform] = v.content;
                }
                setRemixDrafts(nextMap);
                if (res.variants[0]) {
                    setContent(res.variants[0].content);
                    setPreviewTab(res.variants[0].platform);
                }
                if (res.user) setUser(res.user);
                toast.success(`Remixed into ${res.variants.length} platform-native drafts.`);
            } else {
                const res = await api.generatePost({
                    prompt: aiPrompt,
                    tone: aiTone,
                    platforms: selectedPlatforms,
                    includeImage,
                });
                setRemixDrafts({});
                setContent(res.generation.content);
                setSuggestedTags(res.generation.hashtags);
                if (res.generation.mediaUrl) {
                    const generatedUrl = res.generation.mediaUrl;
                    setMediaUrls((prev) => {
                        if (prev.includes(generatedUrl)) return prev;
                        const next = [...prev, generatedUrl].slice(0, MAX_IMAGES);
                        setPreviewSlide(next.length - 1);
                        return next;
                    });
                }
                if (res.user) setUser(res.user);
                toast.success("AI draft generated.");
                if (res.generation.imageNotice) {
                    toast(res.generation.imageNotice, { duration: 5500 });
                }
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : "AI generation failed";
            setError(msg);
            toast.error(msg);
        } finally {
            setGenerating(false);
        }
    };

    const handleSuggestHashtags = async () => {
        const seedText = content.trim() || aiPrompt.trim();
        if (!seedText) {
            const msg = "Write some post text or an AI prompt first to get hashtag ideas.";
            setError(msg);
            toast.error(msg);
            return;
        }
        setError(null);
        setSuggestingTags(true);
        try {
            const res = await api.suggestHashtags({ topic: seedText, platforms: selectedPlatforms });
            setSuggestedTags(res.hashtags);
            toast.success(`Suggested ${res.hashtags.length} hashtags.`);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not generate hashtags";
            setError(msg);
            toast.error(msg);
        } finally {
            setSuggestingTags(false);
        }
    };

    const appendTag = (tag: string) => {
        if (content.includes(tag)) return;
        setContent((prev) => `${prev.trim()}${prev.trim() ? " " : ""}${tag}`);
    };

    const handleRunPreflight = async (overrideContent?: string, keepPreviousScore = false) => {
        const activeDraft = (overrideContent ?? (hasRemixMode ? remixDrafts[previewTab] || content : content)).trim();
        if (activeDraft.length < 10) {
            const msg = "Write or generate a caption first before running the Audience Focus Group.";
            setError(msg);
            toast.error(msg);
            return;
        }
        setError(null);
        setPreflightLoading(true);
        if (!keepPreviousScore) {
            setPreflightPrevScore(null);
        }
        try {
            const targetPlatforms =
                selectedPlatforms.length > 0 ? selectedPlatforms : (["linkedin", "twitter"] as PlatformId[]);
            const res = await api.runAudiencePreflight({
                content: activeDraft,
                platforms: targetPlatforms,
            });
            setPreflightReport(res.report);
            if (res.user) setUser(res.user);
            toast.success(`Audience Pre-Flight scored ${res.report.overallScore}/100.`);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not run Audience Focus Group check";
            setError(msg);
            toast.error(msg);
        } finally {
            setPreflightLoading(false);
        }
    };

    const handleApplyPreflightFix = async (improvedDraft: string) => {
        const prevScore = preflightReport?.overallScore ?? null;
        setPreflightPrevScore(prevScore);
        if (hasRemixMode) {
            setRemixDrafts((prev) => ({ ...prev, [previewTab]: improvedDraft }));
        } else {
            setContent(improvedDraft);
        }
        toast.success("Improved draft applied. Re-scoring...");
        await handleRunPreflight(improvedDraft, true);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileList = Array.from(e.target.files || []);
        if (fileList.length === 0) return;

        const remaining = MAX_IMAGES - mediaUrls.length;
        if (remaining <= 0) {
            toast.error(`You can attach up to ${MAX_IMAGES} images per post.`);
            e.target.value = "";
            return;
        }

        const filesToUpload = fileList.slice(0, remaining);
        if (fileList.length > remaining) {
            toast(`Only attaching the first ${remaining} image${remaining === 1 ? "" : "s"} (max ${MAX_IMAGES} per post).`);
        }

        setUploading(true);
        setError(null);
        try {
            const uploaded = await Promise.all(filesToUpload.map((file) => api.uploadImage(file)));
            const addedUrls = uploaded.map((res) => res.mediaUrl);
            const firstNewIndex = mediaUrls.length;
            setMediaUrls((prev) => [...prev, ...addedUrls].slice(0, MAX_IMAGES));
            setPreviewSlide(firstNewIndex);
            toast.success(
                addedUrls.length === 1
                    ? "Image attached to post."
                    : `Attached ${addedUrls.length} images to your carousel.`
            );
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Upload failed";
            setError(msg);
            toast.error(msg);
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    const moveMedia = (index: number, delta: -1 | 1) => {
        const target = index + delta;
        if (target < 0 || target >= mediaUrls.length) return;
        setMediaUrls((prev) => {
            const next = [...prev];
            const [item] = next.splice(index, 1);
            next.splice(target, 0, item);
            return next;
        });
        if (activeSlide === index) {
            setPreviewSlide(target);
        } else if (activeSlide === target) {
            setPreviewSlide(index);
        }
    };

    const removeMedia = (index: number) => {
        setMediaUrls((prev) => prev.filter((_, i) => i !== index));
        setPreviewSlide((prev) => {
            if (prev > index) return prev - 1;
            if (prev >= mediaUrls.length - 1) return Math.max(0, mediaUrls.length - 2);
            return prev;
        });
    };

    const clearMedia = () => {
        setMediaUrls([]);
        setPreviewSlide(0);
    };

    const handleSubmit = async (mode: "draft" | "schedule" | "publish_now") => {
        setError(null);
        if (!hasRemixMode && !content.trim()) {
            const msg = "Write or generate post content first.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (selectedPlatforms.length === 0) {
            const msg = "Select at least one target platform.";
            setError(msg);
            toast.error(msg);
            return;
        }
        if (mode === "schedule" && !scheduledAt) {
            const msg = "Choose a date and time to schedule your post.";
            setError(msg);
            toast.error(msg);
            return;
        }

        setSubmitting(mode);
        try {
            const scheduledIso = mode === "schedule" ? new Date(scheduledAt).toISOString() : null;
            const primaryMedia = mediaUrls[0] ?? null;

            if (hasRemixMode) {
                const results = await Promise.all(
                    selectedPlatforms.map((platform) =>
                        api.createPost({
                            content: (remixDrafts[platform] || content).trim(),
                            platforms: [platform],
                            mediaUrl: primaryMedia,
                            mediaUrls,
                            mediaType: primaryMedia ? "image" : null,
                            mode,
                            scheduledFor: scheduledIso,
                            isEvergreen: paid && isEvergreen,
                            recycleIntervalDays,
                        })
                    )
                );
                const failed = results.find((r) => mode === "publish_now" && r.post.status === "failed");
                if (failed) {
                    const msg =
                        failed.post.errorMessage ||
                        "Some target accounts aren't connected yet. Connect them in Social Accounts and retry.";
                    setError(msg);
                    toast.error(msg);
                    return;
                }
                const remixMsg =
                    mode === "publish_now"
                        ? `Published ${results.length} platform-native posts.`
                        : mode === "schedule"
                          ? `Scheduled ${results.length} platform-native posts in your queue.`
                          : `Saved ${results.length} platform-native drafts.`;
                toast.success(remixMsg);
                setTimeout(() => navigate("/dashboard/posts"), 900);
                return;
            }

            const res = await api.createPost({
                content,
                platforms: selectedPlatforms,
                mediaUrl: primaryMedia,
                mediaUrls,
                mediaType: primaryMedia ? "image" : null,
                mode,
                scheduledFor: scheduledIso,
                isEvergreen: paid && isEvergreen,
                recycleIntervalDays,
            });

            if (mode === "publish_now" && res.post.status === "failed") {
                const msg =
                    res.post.errorMessage ||
                    "Some target accounts aren't connected yet. Connect them in Social Accounts and retry.";
                setError(msg);
                toast.error(msg);
                return;
            }

            const msg =
                mode === "publish_now"
                    ? "Post published successfully."
                    : mode === "schedule"
                      ? paid && isEvergreen
                          ? `Evergreen post scheduled. Auto-refreshes every ${recycleIntervalDays} days.`
                          : "Post scheduled for automatic publishing."
                      : "Draft saved to your workspace.";
            toast.success(msg);
            setTimeout(() => navigate("/dashboard/posts"), 900);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Failed to save post";
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(null);
        }
    };

    return (
        <div className="space-y-8 pb-6">
            {/* Centered AI Prompt Hero */}
            <div className="max-w-3xl mx-auto pt-2 space-y-4">
                <div className="flex flex-col items-center gap-2">
                    <h1 className="buffer-heading text-2xl sm:text-3xl font-semibold text-center text-[#162633]">
                        What should we create today?
                    </h1>
                </div>

                <form
                    onSubmit={(e) => void handlePrimaryGenerate(e)}
                    className="bg-white rounded-2xl border border-[#d6e2ec] focus-within:border-[#0f6896] focus-within:ring-2 focus-within:ring-[#8ce0ff]/40 shadow-[0_8px_28px_-14px_rgba(22,38,51,0.08)] p-4 sm:p-5 transition-all"
                >
                    <textarea
                        rows={3}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                                void handlePrimaryGenerate();
                            }
                        }}
                        placeholder="Share your idea... (e.g. A post about the launch of our new eco-friendly coffee beans)"
                        className="w-full bg-transparent text-sm sm:text-[15px] text-[#162633] placeholder:text-[#8ea1b0] focus:outline-none resize-none leading-relaxed"
                    />

                    <div className="mt-3 pt-2 flex flex-wrap items-center justify-between gap-2.5">
                        <span className="text-[11px] text-[#7c92a2] hidden sm:inline">
                            {user ? `${Math.max(0, user.ai_credits_limit - user.ai_credits_used)} AI credits left` : ""}
                        </span>

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                            {paid ? (
                                <button
                                    type="button"
                                    onClick={() => setRemixModeToggle((v) => !v)}
                                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border ${
                                        remixModeToggle
                                            ? "bg-[#edf6fb] border-[#9fd6f2] text-[#0f6896]"
                                            : "bg-[#f6f9fb] border-[#e2ebf1] text-[#5e7180] hover:text-[#162633]"
                                    }`}
                                    title="Generate distinct platform-native drafts for each selected channel"
                                >
                                    <LayersIcon className="size-3.5" />
                                    <span>1-to-Many</span>
                                    <span
                                        className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                                            remixModeToggle ? "bg-[#0f6896] justify-end" : "bg-[#cbd8e2] justify-start"
                                        }`}
                                    >
                                        <span className="size-3 rounded-full bg-white shadow-xs" />
                                    </span>
                                </button>
                            ) : (
                                <Link
                                    to="/dashboard/settings#billing"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#f6f9fb] border border-[#e2ebf1] text-[#5e7180] hover:border-[#8ce0ff] hover:text-[#162633] transition-colors"
                                    title="Upgrade to Pro to unlock 1-to-Many Platform Remix"
                                >
                                    <LockIcon className="size-3 text-[#7c92a2]" />
                                    <span>1-to-Many</span>
                                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#edf6fb] text-[#0f6896]">
                                        Pro
                                    </span>
                                </Link>
                            )}

                            <button
                                type="button"
                                onClick={() => setIncludeImage((v) => !v)}
                                disabled={remixModeToggle}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border disabled:opacity-45 ${
                                    includeImage && !remixModeToggle
                                        ? "bg-[#edf6fb] border-[#9fd6f2] text-[#162633]"
                                        : "bg-[#f6f9fb] border-[#e2ebf1] text-[#5e7180] hover:text-[#162633]"
                                }`}
                            >
                                <span>AI Image</span>
                                <span
                                    className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                                        includeImage && !remixModeToggle
                                            ? "bg-[#0f6896] justify-end"
                                            : "bg-[#cbd8e2] justify-start"
                                    }`}
                                >
                                    <span className="size-3.5 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>

                            <button
                                type="submit"
                                disabled={generating}
                                className="inline-flex items-center gap-2 bg-[#162633] hover:bg-[#20374a] text-white text-xs sm:text-sm font-semibold px-5 py-2 rounded-xl transition-colors disabled:opacity-60"
                            >
                                <SparklesIcon className="size-3.5 text-[#8ce0ff]" />
                                <span>{generating ? "Generating..." : "Generate"}</span>
                                <ArrowRightIcon className="size-3.5" />
                            </button>
                        </div>
                    </div>
                </form>

                {/* Centered Tone Pills */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                    {TONES.map((tone) => {
                        const isSelected = aiTone === tone;
                        return (
                            <button
                                key={tone}
                                type="button"
                                onClick={() => setAiTone(tone)}
                                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all border ${
                                    isSelected
                                        ? "bg-[#0f6896] text-white border-[#0f6896] shadow-xs"
                                        : "bg-white text-[#4b6070] border-[#dce6ee] hover:border-[#8ce0ff] hover:text-[#162633]"
                                }`}
                            >
                                {tone}
                            </button>
                        );
                    })}
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    <AlertCircleIcon className="size-4.5 shrink-0 mt-0.5" />
                    <span>{error}</span>
                </div>
            )}

            {/* Classic 2-Column Composer + Live Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-5">
                    {/* Platform Selector */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#162633]">Target Platforms</span>
                            <Link to="/dashboard/accounts" className="text-xs font-medium text-[#0f6896] hover:underline">
                                Manage accounts
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {PLATFORMS.map((p) => {
                                const id = p.id as PlatformId;
                                const active = selectedPlatforms.includes(id);
                                const isConnected = connectedSet.has(id);
                                const Icon = p.icon;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => togglePlatform(id)}
                                        className={`relative rounded-xl border p-3 text-left transition-all ${
                                            active
                                                ? "border-[#0f6896] bg-[#edfaff] ring-1 ring-[#8ce0ff]"
                                                : "border-[#d9e4ec] hover:border-[#8eb0c7] bg-white"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <Icon className="size-4 text-[#162633]" />
                                            {active && (
                                                <span className="size-4 rounded-full bg-[#162633] text-[#8ce0ff] flex items-center justify-center">
                                                    <CheckIcon className="size-2.5" />
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs font-semibold text-[#162633]">{p.name.split(" /")[0]}</div>
                                        <div
                                            className={`text-[10px] mt-0.5 ${
                                                isConnected ? "text-emerald-600" : "text-amber-600"
                                            }`}
                                        >
                                            {isConnected ? "Connected" : "Not linked"}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 1-to-Many Platform Variants (when Remix is active) */}
                    {hasRemixMode && (
                        <div className="bg-[#fbfdfe] rounded-2xl border border-[#0f6896]/40 p-5 space-y-4 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <LayersIcon className="size-4 text-[#0f6896]" />
                                    <span className="text-sm font-semibold text-[#162633]">
                                        1-to-Many Platform Variants ({selectedPlatforms.length})
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setRemixDrafts({})}
                                    className="inline-flex items-center gap-1 text-xs text-[#5e7180] hover:text-[#162633]"
                                >
                                    <XIcon className="size-3.5" /> Switch to single caption
                                </button>
                            </div>
                            <div className="space-y-3">
                                {selectedPlatforms.map((pl) => (
                                    <div key={pl} className="rounded-xl border border-[#d9e4ec] bg-[#f3f7fa]/60 p-3.5 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <PlatformBadge platform={pl} size="xs" />
                                            <span className="text-[11px] text-[#5e7180]">
                                                {(remixDrafts[pl] || "").length} chars
                                            </span>
                                        </div>
                                        <textarea
                                            rows={4}
                                            value={remixDrafts[pl] || ""}
                                            onFocus={() => setPreviewTab(pl)}
                                            onChange={(e) =>
                                                setRemixDrafts((prev) => ({ ...prev, [pl]: e.target.value }))
                                            }
                                            className="w-full rounded-lg border border-[#d9e4ec] bg-white p-2.5 text-sm text-[#162633] outline-[#0f6896]"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Caption & Media */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-semibold text-[#162633]">Post Caption</label>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => void handleSuggestHashtags()}
                                    disabled={suggestingTags}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f6896] hover:underline disabled:opacity-50"
                                >
                                    <HashIcon className="size-3.5" />
                                    {suggestingTags ? "Finding tags..." : "Suggest Hashtags"}
                                </button>
                                <span
                                    className={`text-xs tabular-nums ${
                                        selectedPlatforms.includes("twitter") && content.length > 280
                                            ? "text-amber-600 font-medium"
                                            : "text-[#5e7180]"
                                    }`}
                                >
                                    {content.length} chars
                                </span>
                            </div>
                        </div>

                        <textarea
                            rows={6}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder="Write your post caption here..."
                            className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa]/60 p-3.5 text-sm text-[#162633] outline-[#0f6896] resize-y"
                        />

                        {suggestedTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {suggestedTags.map((tag) => (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => appendTag(tag)}
                                        className="text-xs px-2.5 py-1 rounded-full bg-[#f3f7fa] hover:bg-[#d5f3ff] hover:text-[#0f6896] text-[#3d4e5c] transition-colors"
                                    >
                                        + {tag}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="pt-2 border-t border-[#e9f0f5] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-[#3d4e5c] uppercase tracking-wider">
                                        {mediaUrls.length > 1 ? "Carousel Media" : "Media Attachments"}
                                    </span>
                                    <span className="text-[11px] font-medium text-[#5e7180] tabular-nums">
                                        {mediaUrls.length} / {MAX_IMAGES}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {mediaUrls.length < MAX_IMAGES && (
                                        <label className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-[#f3f7fa] hover:bg-[#e9f0f5] text-[#162633] cursor-pointer transition-colors">
                                            <ImagePlusIcon className="size-3.5" />
                                            <span>
                                                {uploading
                                                    ? "Uploading..."
                                                    : mediaUrls.length > 0
                                                      ? "Add Images"
                                                      : "Upload Images"}
                                            </span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                className="hidden"
                                                onChange={(e) => void handleFileUpload(e)}
                                                disabled={uploading}
                                            />
                                        </label>
                                    )}
                                    {mediaUrls.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={clearMedia}
                                            className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 px-2 py-1"
                                        >
                                            <Trash2Icon className="size-3.5" /> Clear all
                                        </button>
                                    )}
                                </div>
                            </div>

                            {mediaUrls.length === 0 ? (
                                <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#cbd8e2] bg-[#f6f9fb]/70 hover:border-[#0f6896] hover:bg-[#edf6fb]/50 px-4 py-5 text-center cursor-pointer transition-colors">
                                    <ImagePlusIcon className="size-5 text-[#5e7180]" />
                                    <span className="text-xs font-medium text-[#162633]">
                                        {uploading ? "Uploading images..." : "Attach up to 10 images for a single post or carousel"}
                                    </span>
                                    <span className="text-[11px] text-[#7c92a2]">
                                        PNG, JPG, WebP, or GIF. Select multiple files at once.
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => void handleFileUpload(e)}
                                        disabled={uploading}
                                    />
                                </label>
                            ) : (
                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                                    {mediaUrls.map((src, idx) => {
                                        const isActive = idx === activeSlide;
                                        return (
                                            <div
                                                key={`${src}-${idx}`}
                                                className={`group relative aspect-square rounded-xl overflow-hidden border-2 bg-white transition-all ${
                                                    isActive
                                                        ? "border-[#0f6896] ring-2 ring-[#8ce0ff]/50"
                                                        : "border-[#dce6ee] hover:border-[#8eb0c7]"
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewSlide(idx)}
                                                    className="w-full h-full block focus:outline-none"
                                                    aria-label={`Preview image ${idx + 1}`}
                                                >
                                                    <img
                                                        src={src}
                                                        alt={`Attachment ${idx + 1}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </button>
                                                <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#162633]/80 text-white text-[10px] font-semibold tabular-nums">
                                                    {idx + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeMedia(idx)}
                                                    aria-label={`Remove image ${idx + 1}`}
                                                    className="absolute top-1.5 right-1.5 size-5 rounded-full bg-[#162633]/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                                                >
                                                    <XIcon className="size-3" />
                                                </button>
                                                {mediaUrls.length > 1 && (
                                                    <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                                        <button
                                                            type="button"
                                                            disabled={idx === 0}
                                                            onClick={() => moveMedia(idx, -1)}
                                                            aria-label={`Move image ${idx + 1} left`}
                                                            className="size-5 rounded-full bg-[#162633]/80 text-white flex items-center justify-center disabled:opacity-30 hover:bg-[#0f6896]"
                                                        >
                                                            <ChevronLeftIcon className="size-3" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={idx === mediaUrls.length - 1}
                                                            onClick={() => moveMedia(idx, 1)}
                                                            aria-label={`Move image ${idx + 1} right`}
                                                            className="size-5 rounded-full bg-[#162633]/80 text-white flex items-center justify-center disabled:opacity-30 hover:bg-[#0f6896]"
                                                        >
                                                            <ChevronRightIcon className="size-3" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {mediaUrls.length < MAX_IMAGES && (
                                        <label
                                            className="aspect-square rounded-xl border border-dashed border-[#cbd8e2] bg-[#f6f9fb] hover:border-[#0f6896] hover:bg-[#edf6fb]/60 flex flex-col items-center justify-center gap-1 text-[#5e7180] hover:text-[#0f6896] cursor-pointer transition-colors"
                                            title="Add more images"
                                        >
                                            <PlusIcon className="size-4" />
                                            <span className="text-[11px] font-medium">Add</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                className="hidden"
                                                onChange={(e) => void handleFileUpload(e)}
                                                disabled={uploading}
                                            />
                                        </label>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Signature Differentiator: Live Audience Focus Group + Virality Pre-Flight */}
                    <AudienceFocusGroup
                        content={hasRemixMode ? remixDrafts[previewTab] || content : content}
                        report={preflightReport}
                        previousScore={preflightPrevScore}
                        loading={preflightLoading}
                        locked={!paid}
                        onRunTest={handleRunPreflight}
                        onApplyAndRescore={handleApplyPreflightFix}
                    />

                    {/* Schedule, Evergreen & Submit Bar */}
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <label className="text-sm font-semibold text-[#162633] block">Schedule Date &amp; Time</label>
                                <span className="text-xs text-[#5e7180]">
                                    Published automatically at your chosen time
                                </span>
                            </div>
                            <input
                                type="datetime-local"
                                value={scheduledAt}
                                onChange={(e) => setScheduledAt(e.target.value)}
                                className="rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>

                        {paid ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#f3f7fa] border border-[#dce6ee] px-4 py-3">
                                <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={isEvergreen}
                                        onChange={(e) => setIsEvergreen(e.target.checked)}
                                        className="accent-[#0f6896] mt-0.5 rounded"
                                    />
                                    <span>
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162633]">
                                            <Repeat2Icon className="size-3.5 text-[#0f6896]" />
                                            Evergreen Relay (Auto-Recycle)
                                        </span>
                                        <span className="block text-[11px] text-[#5e7180]">
                                            Automatically rewrite with fresh wording and re-queue after publishing
                                        </span>
                                    </span>
                                </label>
                                {isEvergreen && (
                                    <CustomSelect
                                        value={String(recycleIntervalDays)}
                                        onChange={(v) => setRecycleIntervalDays(Number(v))}
                                        size="sm"
                                        align="right"
                                        ariaLabel="Evergreen recycle interval"
                                        className="w-36 self-start sm:self-center shrink-0"
                                        options={[
                                            { value: "7", label: "Every 7 days" },
                                            { value: "14", label: "Every 14 days" },
                                            { value: "30", label: "Every 30 days" },
                                        ]}
                                    />
                                )}
                            </div>
                        ) : (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#f6f9fb] border border-[#dce6ee] px-4 py-3">
                                <div className="flex items-start gap-2.5">
                                    <LockIcon className="size-3.5 text-[#7c92a2] mt-0.5 shrink-0" />
                                    <div>
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162633]">
                                            Evergreen Relay (Auto-Recycle)
                                            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#edf6fb] text-[#0f6896]">
                                                Pro
                                            </span>
                                        </span>
                                        <span className="block text-[11px] text-[#5e7180]">
                                            Upgrade to Pro to rewrite and re-queue evergreen posts automatically.
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    to="/dashboard/settings#billing"
                                    className="self-start sm:self-center text-xs font-semibold text-[#0f6896] hover:text-[#162633] whitespace-nowrap"
                                >
                                    Upgrade
                                </Link>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-[#e9f0f5]">
                            <button
                                type="button"
                                disabled={submitting !== null}
                                onClick={() => void handleSubmit("draft")}
                                className="inline-flex items-center justify-center gap-1.5 text-sm font-medium px-4 py-2.5 rounded-full border border-[#d9e4ec] text-[#3d4e5c] hover:bg-[#f3f7fa] disabled:opacity-50"
                            >
                                <SaveIcon className="size-4" />
                                {submitting === "draft" ? "Saving..." : "Save Draft"}
                            </button>
                            <button
                                type="button"
                                disabled={submitting !== null}
                                onClick={() => void handleSubmit("schedule")}
                                className="inline-flex items-center justify-center gap-1.5 text-sm font-medium px-5 py-2.5 rounded-full bg-[#20374a] hover:bg-[#162633] text-white disabled:opacity-50"
                            >
                                <CalendarClockIcon className="size-4" />
                                {submitting === "schedule" ? "Scheduling..." : "Schedule Post"}
                            </button>
                            <button
                                type="button"
                                disabled={submitting !== null}
                                onClick={() => void handleSubmit("publish_now")}
                                className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-5 py-2.5 rounded-full bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] disabled:opacity-50"
                            >
                                <SendIcon className="size-4" />
                                {submitting === "publish_now" ? "Publishing..." : "Publish Now"}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Live Preview */}
                <div className="lg:col-span-5 lg:sticky lg:top-20 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="buffer-heading text-xl font-semibold">Live Preview</h2>
                        <div className="flex gap-1">
                            {(selectedPlatforms.length > 0 ? selectedPlatforms : (["linkedin"] as PlatformId[])).map((pl) => (
                                <button
                                    key={pl}
                                    type="button"
                                    onClick={() => setPreviewTab(pl)}
                                    className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
                                        previewTab === pl
                                            ? "bg-[#8ce0ff] text-[#162633]"
                                            : "bg-[#f3f7fa] text-[#3d4e5c] hover:bg-[#e9f0f5]"
                                    }`}
                                >
                                    {pl}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-[#d9e4ec] bg-[#f3f7fa]/70 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="size-9 rounded-full bg-[#8ce0ff] text-[#162633] flex items-center justify-center text-sm font-bold">
                                    {user?.name?.charAt(0).toUpperCase() || "P"}
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-[#162633]">
                                        {accounts.find((a) => a.platform === previewTab)?.display_name || user?.name || "PostRelay"}
                                    </div>
                                    <div className="text-xs text-[#5e7180]">
                                        {accounts.find((a) => a.platform === previewTab)?.handle || `@${previewTab}_account`} · Scheduled
                                    </div>
                                </div>
                            </div>
                            <PlatformBadge platform={previewTab} size="xs" />
                        </div>

                        <p className="text-sm text-[#3d4e5c] whitespace-pre-wrap leading-relaxed min-h-16">
                            {(hasRemixMode ? remixDrafts[previewTab] : content)?.trim() ||
                                "Your post preview will appear here as you write or generate with AI..."}
                        </p>

                        {mediaUrls.length > 0 && (
                            <div className="space-y-2">
                                <div className="relative rounded-xl overflow-hidden border border-[#d9e4ec] bg-white">
                                    <img
                                        src={mediaUrls[activeSlide]}
                                        alt={`Post preview slide ${activeSlide + 1}`}
                                        className="w-full max-h-72 object-cover"
                                    />
                                    {mediaUrls.length > 1 && (
                                        <>
                                            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#162633]/80 text-white text-[11px] font-semibold tabular-nums backdrop-blur-xs">
                                                {activeSlide + 1} / {mediaUrls.length}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPreviewSlide((prev) =>
                                                        prev <= 0 ? mediaUrls.length - 1 : prev - 1
                                                    )
                                                }
                                                aria-label="Previous image"
                                                className="absolute left-2.5 top-1/2 -translate-y-1/2 size-7 rounded-full bg-[#162633]/75 hover:bg-[#162633] text-white flex items-center justify-center transition-colors"
                                            >
                                                <ChevronLeftIcon className="size-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPreviewSlide((prev) =>
                                                        prev >= mediaUrls.length - 1 ? 0 : prev + 1
                                                    )
                                                }
                                                aria-label="Next image"
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 size-7 rounded-full bg-[#162633]/75 hover:bg-[#162633] text-white flex items-center justify-center transition-colors"
                                            >
                                                <ChevronRightIcon className="size-4" />
                                            </button>
                                        </>
                                    )}
                                </div>
                                {mediaUrls.length > 1 && (
                                    <div className="flex items-center justify-center gap-1.5">
                                        {mediaUrls.map((_, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setPreviewSlide(idx)}
                                                aria-label={`Go to slide ${idx + 1}`}
                                                className={`h-1.5 rounded-full transition-all ${
                                                    idx === activeSlide
                                                        ? "w-4 bg-[#0f6896]"
                                                        : "w-1.5 bg-[#cbd8e2] hover:bg-[#8eb0c7]"
                                                }`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-[#d9e4ec]/80 text-[11px] text-[#5e7180]">
                            <span>Like · Comment · Share</span>
                            <span>PostRelay Preview</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
