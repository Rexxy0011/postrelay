import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    SparklesIcon,
    ZapIcon,
    PlusIcon,
    Trash2Icon,
    PlayIcon,
    ArrowUpRightIcon,
    LockIcon,
    MessageSquareIcon,
    AtSignIcon,
    MailIcon,
    SmileIcon,
    BriefcaseIcon,
    FlameIcon,
    GlobeIcon,
    Link2Icon,
    FileTextIcon,
    XIcon,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiX } from "@icons-pack/react-simple-icons";
import { api, type AiGeneration, type AiRule, type PlatformId, type PostItem } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { getPlanLimits } from "@/config/plans";
import { PlatformBadge } from "@/components/ui/PlatformBadge";
import { CustomSelect, type SelectOption } from "@/components/ui/CustomSelect";

function MiniLinkedIn({ className = "size-3.5" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

const PLATFORM_OPTIONS: SelectOption<PlatformId>[] = [
    { value: "instagram", label: "Instagram", icon: <SiInstagram className="size-3.5" /> },
    { value: "twitter", label: "Twitter / X", icon: <SiX className="size-3" /> },
    { value: "linkedin", label: "LinkedIn", icon: <MiniLinkedIn className="size-3.5" /> },
    { value: "facebook", label: "Facebook", icon: <SiFacebook className="size-3.5" /> },
];

const TRIGGER_OPTIONS: SelectOption<"comment" | "mention" | "dm">[] = [
    {
        value: "comment",
        label: "Comment",
        description: "Reply on post comments",
        icon: <MessageSquareIcon className="size-3.5" />,
    },
    {
        value: "mention",
        label: "Mention",
        description: "When someone tags you",
        icon: <AtSignIcon className="size-3.5" />,
    },
    {
        value: "dm",
        label: "Direct Message",
        description: "Auto-answer inbox DMs",
        icon: <MailIcon className="size-3.5" />,
    },
];

const TONE_OPTIONS: SelectOption[] = [
    { value: "Friendly", label: "Friendly", description: "Warm & conversational", icon: <SmileIcon className="size-3.5" /> },
    {
        value: "Professional",
        label: "Professional",
        description: "Clear & helpful",
        icon: <BriefcaseIcon className="size-3.5" />,
    },
    { value: "Witty", label: "Witty", description: "Playful & memorable", icon: <FlameIcon className="size-3.5" /> },
];

function validPlatformParam(raw: string | null): PlatformId {
    if (raw === "instagram" || raw === "twitter" || raw === "linkedin" || raw === "facebook") {
        return raw;
    }
    return "instagram";
}

function summarizeCaption(text: string, maxLen = 54): string {
    const singleLine = text.replace(/\s+/g, " ").trim();
    return singleLine.length > maxLen ? `${singleLine.slice(0, maxLen).trim()}...` : singleLine;
}

function statusOrder(status: PostItem["status"]): number {
    if (status === "published") return 0;
    if (status === "scheduled") return 1;
    if (status === "draft") return 2;
    return 3;
}

export default function AiStudio() {
    const { user } = useAuth();
    const planLimits = getPlanLimits(user?.plan);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const initialPostId = searchParams.get("postId") || "";
    const initialPlatform = validPlatformParam(searchParams.get("platform"));

    const [tab, setTab] = useState<"rules" | "history">(() =>
        searchParams.get("tab") === "history" ? "history" : "rules"
    );
    const [rules, setRules] = useState<AiRule[]>([]);
    const [posts, setPosts] = useState<PostItem[]>([]);
    const [generations, setGenerations] = useState<AiGeneration[]>([]);
    const [loading, setLoading] = useState(true);
    const [ruleError, setRuleError] = useState<string | null>(null);

    const [name, setName] = useState("");
    const [platform, setPlatform] = useState<PlatformId>(initialPlatform);
    const [triggerType, setTriggerType] = useState<"comment" | "mention" | "dm">("comment");
    const [selectedPostId, setSelectedPostId] = useState<string>(initialPostId);
    const [keywords, setKeywords] = useState("");
    const [replyTone, setReplyTone] = useState("Friendly");
    const [instructions, setInstructions] = useState("");
    const [creating, setCreating] = useState(false);

    const [testingRule, setTestingRule] = useState<AiRule | null>(null);
    const [sampleComment, setSampleComment] = useState("Love this! How much does it cost to get started?");
    const [replyResult, setReplyResult] = useState<{
        reply: string;
        providerMode: string;
        linkedPostUsed?: boolean;
    } | null>(null);
    const [testing, setTesting] = useState(false);

    useEffect(() => {
        let active = true;
        Promise.all([api.getRules(), api.getGenerations(), api.getPosts()])
            .then(([rRes, gRes, pRes]) => {
                if (!active) return;
                setRules(rRes.rules);
                setGenerations(gRes.generations);
                setPosts(pRes.posts);
                if (initialPostId) {
                    const matched = pRes.posts.find((p) => p.id === initialPostId);
                    if (matched) {
                        setSelectedPostId(matched.id);
                        if (matched.platforms.length > 0 && !matched.platforms.includes(initialPlatform)) {
                            setPlatform(matched.platforms[0]);
                        }
                    } else {
                        setSelectedPostId("");
                    }
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [initialPostId, initialPlatform]);

    const platformPosts = useMemo(() => {
        return posts
            .filter((p) => p.platforms.includes(platform) && p.status !== "failed")
            .sort((a, b) => statusOrder(a.status) - statusOrder(b.status));
    }, [posts, platform]);

    const selectedPost = useMemo(
        () => platformPosts.find((p) => p.id === selectedPostId) || null,
        [platformPosts, selectedPostId]
    );

    const postOptions: SelectOption<string>[] = useMemo(() => {
        const base: SelectOption<string>[] = [
            {
                value: "",
                label: "All posts on this channel",
                description: `Applies to any ${platform} post`,
                icon: <GlobeIcon className="size-3.5" />,
            },
        ];
        for (const p of platformPosts) {
            const dateRef = p.publishedAt || p.scheduledFor || p.createdAt;
            const dateLabel = new Date(dateRef).toLocaleDateString([], { month: "short", day: "numeric" });
            const statusLabel = p.status.charAt(0).toUpperCase() + p.status.slice(1);
            base.push({
                value: p.id,
                label: summarizeCaption(p.content, 44),
                description: `${statusLabel} · ${dateLabel}`,
                icon: <FileTextIcon className="size-3.5" />,
            });
        }
        return base;
    }, [platformPosts, platform]);

    const handlePlatformChange = (nextPlatform: PlatformId) => {
        setPlatform(nextPlatform);
        if (selectedPostId) {
            const stillMatches = posts.some((p) => p.id === selectedPostId && p.platforms.includes(nextPlatform));
            if (!stillMatches) {
                setSelectedPostId("");
            }
        }
    };

    const ruleLimitReached =
        planLimits.maxAutoEngageRules !== null && rules.length >= planLimits.maxAutoEngageRules;

    const handleCreateRule = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || ruleLimitReached) return;
        setRuleError(null);
        setCreating(true);
        try {
            const { rule } = await api.createRule({
                name,
                platform,
                triggerType,
                postId: selectedPostId || null,
                keywords,
                replyTone,
                instructions,
            });
            setRules((prev) => [rule, ...prev]);
            setName("");
            setSelectedPostId("");
            setKeywords("");
            setInstructions("");
            toast.success(
                rule.targetPost
                    ? `Rule "${rule.name}" linked to post.`
                    : `Auto-Engage rule "${rule.name}" created.`
            );
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not create Auto-Engage rule";
            setRuleError(msg);
            toast.error(msg);
        } finally {
            setCreating(false);
        }
    };

    const handleToggleRule = async (rule: AiRule) => {
        const { rule: updated } = await api.updateRule(rule.id, { isActive: !rule.isActive });
        setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
        toast.success(`Rule "${rule.name}" ${updated.isActive ? "enabled" : "paused"}.`);
    };

    const handleUnlinkPost = async (rule: AiRule) => {
        const { rule: updated } = await api.updateRule(rule.id, { postId: null });
        setRules((prev) => prev.map((r) => (r.id === rule.id ? updated : r)));
        if (testingRule?.id === rule.id) {
            setTestingRule(updated);
        }
        toast("Rule now applies to all posts on this channel.");
    };

    const handleDeleteRule = async (id: string) => {
        await api.deleteRule(id);
        setRules((prev) => prev.filter((r) => r.id !== id));
        if (testingRule?.id === id) {
            setTestingRule(null);
        }
        toast("Auto-Engage rule deleted.");
    };

    const handleDeleteGen = async (id: string) => {
        await api.deleteGeneration(id);
        setGenerations((prev) => prev.filter((g) => g.id !== id));
        toast("Saved generation removed.");
    };

    const handleTestReply = async () => {
        if (!testingRule || !sampleComment.trim()) return;
        setTesting(true);
        setReplyResult(null);
        try {
            const res = await api.previewReply({
                ruleId: testingRule.id,
                postId: testingRule.postId,
                commentText: sampleComment,
                platform: testingRule.platform,
                tone: testingRule.replyTone,
                instructions: testingRule.instructions,
            });
            setReplyResult(res);
            setRules((prev) =>
                prev.map((r) => (r.id === testingRule.id ? { ...r, triggeredCount: r.triggeredCount + 1 } : r))
            );
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not generate reply preview");
        } finally {
            setTesting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="buffer-heading text-3xl font-semibold">AI Studio & Auto-Engage</h1>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Link AI reply rules to specific posts or entire channels, and reuse your generated drafts.
                    </p>
                </div>

                <div className="inline-flex flex-wrap rounded-2xl sm:rounded-full bg-[#fbfdfe] border border-[#d9e4ec] p-1 self-start gap-1">
                    <button
                        type="button"
                        onClick={() => setTab("rules")}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full transition-colors ${
                            tab === "rules" ? "bg-[#8ce0ff] text-[#162633]" : "text-[#3d4e5c] hover:text-[#162633]"
                        }`}
                    >
                        <ZapIcon className="size-3.5" /> Auto-Engage Rules ({rules.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab("history")}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full transition-colors ${
                            tab === "history" ? "bg-[#8ce0ff] text-[#162633]" : "text-[#3d4e5c] hover:text-[#162633]"
                        }`}
                    >
                        <SparklesIcon className="size-3.5" /> Generation History ({generations.length})
                    </button>
                </div>
            </div>

            {tab === "rules" ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                        onSubmit={handleCreateRule}
                        className="lg:col-span-5 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-4"
                    >
                        <h2 className="buffer-heading text-xl font-semibold">Create AI Auto-Engage Rule</h2>
                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Rule Name</label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. ML 350 Price & Inspection Replies"
                                className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Platform</label>
                                <CustomSelect
                                    value={platform}
                                    onChange={handlePlatformChange}
                                    options={PLATFORM_OPTIONS}
                                    ariaLabel="Select platform"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Trigger</label>
                                <CustomSelect
                                    value={triggerType}
                                    onChange={setTriggerType}
                                    options={TRIGGER_OPTIONS}
                                    ariaLabel="Select trigger"
                                />
                            </div>
                        </div>

                        {/* Link to a specific post or all posts on this channel */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="block text-xs font-medium text-[#3d4e5c]">Target Post</label>
                                <span className="text-[11px] text-[#6c8090]">
                                    {platformPosts.length} {platform} {platformPosts.length === 1 ? "post" : "posts"} available
                                </span>
                            </div>
                            <CustomSelect
                                value={selectedPostId}
                                onChange={setSelectedPostId}
                                options={postOptions}
                                ariaLabel="Select target post"
                            />
                            {selectedPost && (
                                <div className="rounded-xl border border-[#dce6ee] bg-white p-2.5 flex items-center gap-2.5">
                                    {selectedPost.mediaUrl && (
                                        <img
                                            src={selectedPost.mediaUrl}
                                            alt=""
                                            className="size-10 rounded-lg object-cover border border-[#e3edf4] shrink-0"
                                        />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0f6896]">
                                            Linked {selectedPost.status} post
                                        </div>
                                        <p className="text-xs text-[#243746] line-clamp-1">
                                            {selectedPost.content}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPostId("")}
                                        aria-label="Clear selected post"
                                        className="p-1 rounded-md text-[#6c8090] hover:text-[#162633] hover:bg-[#f3f7fa]"
                                    >
                                        <XIcon className="size-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Keywords</label>
                                <input
                                    type="text"
                                    value={keywords}
                                    onChange={(e) => setKeywords(e.target.value)}
                                    placeholder="price, slide 1, details, dm"
                                    className="w-full rounded-xl border border-[#d6e2ec] bg-white px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Reply Tone</label>
                                <CustomSelect
                                    value={replyTone}
                                    onChange={setReplyTone}
                                    options={TONE_OPTIONS}
                                    ariaLabel="Select reply tone"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-[#3d4e5c] mb-1">AI Reply Instructions</label>
                            <textarea
                                rows={3}
                                value={instructions}
                                onChange={(e) => setInstructions(e.target.value)}
                                placeholder="Guide how PostRelay should answer comments (the linked post caption is included automatically)..."
                                className="w-full rounded-xl border border-[#d6e2ec] bg-white p-3 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>

                        {ruleError && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                                {ruleError}
                            </div>
                        )}

                        {ruleLimitReached ? (
                            <div className="rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-3.5 space-y-2.5">
                                <div className="flex items-start gap-2 text-xs text-[#3d4e5c]">
                                    <LockIcon className="size-3.5 text-[#5e7180] shrink-0 mt-0.5" />
                                    <span>
                                        Starter (Free) includes {planLimits.maxAutoEngageRules} Auto-Engage rule. Upgrade
                                        to Pro for unlimited rules.
                                    </span>
                                </div>
                                <Link
                                    to="/dashboard/settings#billing"
                                    className="w-full inline-flex items-center justify-center gap-1.5 bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold py-2.5 rounded-full transition-colors"
                                >
                                    <span>Upgrade to Pro</span>
                                    <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                                </Link>
                            </div>
                        ) : (
                            <button
                                type="submit"
                                disabled={creating}
                                className="w-full inline-flex items-center justify-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-sm font-semibold py-2.5 rounded-full disabled:opacity-50"
                            >
                                <PlusIcon className="size-4" />
                                {creating ? "Saving Rule..." : "Add Auto-Engage Rule"}
                            </button>
                        )}
                    </form>

                    <div className="lg:col-span-7 space-y-4">
                        {loading ? (
                            <div className="h-40 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 animate-pulse" />
                        ) : rules.length === 0 ? (
                            <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-10 text-center text-sm text-[#5e7180]">
                                No AI rules yet. Pick a post on the left and create your first Auto-Engage rule.
                            </div>
                        ) : (
                            rules.map((rule) => (
                                <div
                                    key={rule.id}
                                    className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="font-semibold text-[#162633] text-sm">{rule.name}</h3>
                                                <PlatformBadge platform={rule.platform} size="xs" />
                                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#e9f0f5] text-[#3d4e5c] capitalize">
                                                    {rule.triggerType}
                                                </span>
                                                {!rule.targetPost && (
                                                    <span className="text-[11px] text-[#6c8090]">
                                                        All {rule.platform} posts
                                                    </span>
                                                )}
                                            </div>
                                            {rule.keywords && (
                                                <p className="text-xs text-[#5e7180] mt-1">Keywords: {rule.keywords}</p>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => void handleToggleRule(rule)}
                                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors shrink-0 ${
                                                rule.isActive
                                                    ? "bg-[#d4f7ea] text-[#116b52] border border-[#a8e9d2]"
                                                    : "bg-[#e9f0f5] text-[#5e7180] border border-[#d9e4ec]"
                                            }`}
                                        >
                                            {rule.isActive ? "Active" : "Paused"}
                                        </button>
                                    </div>

                                    {rule.targetPost && (
                                        <div className="rounded-xl border border-[#e3edf4] bg-white p-2.5 flex items-center gap-3">
                                            {rule.targetPost.mediaUrl ? (
                                                <img
                                                    src={rule.targetPost.mediaUrl}
                                                    alt=""
                                                    className="size-10 rounded-lg object-cover border border-[#dce6ee] shrink-0"
                                                />
                                            ) : (
                                                <div className="size-10 rounded-lg bg-[#f3f7fa] border border-[#dce6ee] flex items-center justify-center text-[#5e7180] shrink-0">
                                                    <FileTextIcon className="size-4" />
                                                </div>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#0f6896]">
                                                    <Link2Icon className="size-3" />
                                                    <span>Linked {rule.targetPost.status} post</span>
                                                </div>
                                                <p className="text-xs text-[#243746] line-clamp-1 mt-0.5">
                                                    {rule.targetPost.content}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => void handleUnlinkPost(rule)}
                                                className="text-[11px] font-medium text-[#6c8090] hover:text-[#162633] px-2 py-1 rounded-md hover:bg-[#f3f7fa] shrink-0"
                                            >
                                                Unlink
                                            </button>
                                        </div>
                                    )}

                                    {rule.instructions && (
                                        <p className="text-xs text-[#3d4e5c] bg-[#f3f7fa] rounded-xl p-3">{rule.instructions}</p>
                                    )}

                                    <div className="flex items-center justify-between pt-1 text-xs text-[#5e7180]">
                                        <span>
                                            Tone: <strong className="text-[#162633]">{rule.replyTone}</strong> ·{" "}
                                            {rule.triggeredCount} replies generated
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setTestingRule(rule);
                                                    setReplyResult(null);
                                                }}
                                                className="inline-flex items-center gap-1 font-medium text-[#0f6896] hover:bg-[#8ce0ff] hover:text-[#162633] px-2.5 py-1 rounded-full bg-[#d5f3ff] transition-colors"
                                            >
                                                <PlayIcon className="size-3" /> Test Reply
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleDeleteRule(rule.id)}
                                                className="p-1.5 text-[#5e7180] hover:text-rose-600"
                                            >
                                                <Trash2Icon className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}

                        {testingRule && (
                            <div className="bg-linear-to-br from-[#edfaff] to-[#fbfdfe] rounded-2xl border border-[#8ce0ff] p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-[#162633]">
                                            <MessageSquareIcon className="size-4 text-[#0f6896] shrink-0" />
                                            <span className="truncate">Preview Reply for "{testingRule.name}"</span>
                                        </div>
                                        {testingRule.targetPost && (
                                            <p className="text-[11px] text-[#0f6896] mt-0.5 truncate">
                                                Reading linked post: "{summarizeCaption(testingRule.targetPost.content, 64)}"
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setTestingRule(null)}
                                        className="text-xs text-[#5e7180] hover:text-[#162633] shrink-0"
                                    >
                                        Close
                                    </button>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        value={sampleComment}
                                        onChange={(e) => setSampleComment(e.target.value)}
                                        className="flex-1 bg-white border border-[#d9e4ec] rounded-xl px-3.5 py-2 text-sm text-[#162633] outline-[#0f6896]"
                                        placeholder="Enter an incoming user comment..."
                                    />
                                    <button
                                        type="button"
                                        disabled={testing}
                                        onClick={() => void handleTestReply()}
                                        className="px-4 py-2.5 sm:py-2 rounded-xl bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs font-semibold disabled:opacity-50 shrink-0"
                                    >
                                        {testing ? "Thinking..." : "Generate Reply"}
                                    </button>
                                </div>

                                {replyResult && (
                                    <div className="bg-white rounded-xl border border-[#d9e4ec] p-3.5 space-y-1">
                                        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold text-[#0f6896]">
                                            <span>AI Reply</span>
                                            {replyResult.linkedPostUsed && (
                                                <span className="text-[10px] font-medium normal-case text-[#5e7180]">
                                                    Grounded in linked post
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-sm text-[#162633] leading-relaxed">{replyResult.reply}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {generations.length === 0 ? (
                        <div className="md:col-span-2 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-12 text-center text-sm text-[#5e7180]">
                            No AI generations yet. Visit Compose to generate captions and visuals.
                        </div>
                    ) : (
                        generations.map((g) => (
                            <div
                                key={g.id}
                                className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 flex flex-col gap-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#d5f3ff] text-[#0f6896]">
                                        {g.tone} · {g.providerMode}
                                    </span>
                                    <span className="text-[11px] text-[#5e7180]">
                                        {new Date(g.createdAt).toLocaleDateString()}
                                    </span>
                                </div>
                                <p className="text-xs text-[#5e7180] italic">Prompt: "{g.prompt}"</p>
                                {g.mediaUrl && (
                                    <img
                                        src={g.mediaUrl}
                                        alt=""
                                        className="w-full h-36 object-cover rounded-xl border border-[#d9e4ec]"
                                    />
                                )}
                                <p className="text-sm text-[#3d4e5c] whitespace-pre-line line-clamp-4 flex-1">
                                    {g.content}
                                </p>
                                <div className="flex items-center justify-between pt-2 border-t border-[#e9f0f5]">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            navigate("/dashboard/create", {
                                                state: { content: g.content, mediaUrl: g.mediaUrl },
                                            })
                                        }
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f6896] hover:underline"
                                    >
                                        Use in Composer <ArrowUpRightIcon className="size-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleDeleteGen(g.id)}
                                        className="text-[#5e7180] hover:text-rose-600 p-1"
                                    >
                                        <Trash2Icon className="size-3.5" />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
