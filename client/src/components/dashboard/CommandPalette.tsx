import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ActivityIcon,
    ArrowRightIcon,
    BarChart3Icon,
    CalendarDaysIcon,
    FileTextIcon,
    LayoutDashboardIcon,
    LightbulbIcon,
    PenSquareIcon,
    PlusIcon,
    SearchIcon,
    SettingsIcon,
    Share2Icon,
    SparklesIcon,
    ZapIcon,
} from "lucide-react";
import { api, type IdeaItem, type PostItem, type SocialAccount } from "@/services/api";
import { PlatformIconTile } from "@/components/ui/PlatformBadge";

interface CommandPaletteProps {
    open: boolean;
    onClose: () => void;
    accounts: SocialAccount[];
}

interface PaletteItem {
    id: string;
    group: "Quick Actions" | "Channels" | "Recent Posts" | "Ideas" | "Capture";
    title: string;
    subtitle?: string;
    keywords?: string;
    icon: React.ReactNode;
    onSelect: () => void | Promise<void>;
}

function summarize(text: string, max = 56): string {
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > max ? `${clean.slice(0, max).trim()}...` : clean;
}

export function CommandPalette({ open, onClose, accounts }: CommandPaletteProps) {
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const [posts, setPosts] = useState<PostItem[]>([]);
    const [ideas, setIdeas] = useState<IdeaItem[]>([]);
    const [savingIdea, setSavingIdea] = useState(false);

    useEffect(() => {
        if (!open) return;
        const timer = window.setTimeout(() => inputRef.current?.focus(), 10);

        let active = true;
        Promise.all([api.getPosts(), api.getIdeas()])
            .then(([pRes, iRes]) => {
                if (!active) return;
                setPosts(pRes.posts.slice(0, 8));
                setIdeas(iRes.ideas.slice(0, 8));
            })
            .catch(() => {});

        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [open]);

    const items = useMemo<PaletteItem[]>(() => {
        const go = (to: string, state?: unknown) => {
            onClose();
            navigate(to, state ? { state } : undefined);
        };

        const quickActions: PaletteItem[] = [
            {
                id: "act-compose",
                group: "Quick Actions",
                title: "Compose new post",
                subtitle: "Write, attach up to 10 carousel images, or draft with AI",
                keywords: "new post create write ai caption carousel",
                icon: <PenSquareIcon className="size-4 text-[#0f6896]" />,
                onSelect: () => go("/dashboard/create"),
            },
            {
                id: "act-queue",
                group: "Quick Actions",
                title: "Open Publish Queue",
                subtitle: "View scheduled posts, calendar, and gap autopilot",
                keywords: "schedule queue calendar publish posts",
                icon: <CalendarDaysIcon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/posts"),
            },
            {
                id: "act-ideas",
                group: "Quick Actions",
                title: "Open Ideas Board",
                subtitle: "Manage hooks, notes, and upcoming post ideas",
                keywords: "ideas notes brainstorm hooks board",
                icon: <LightbulbIcon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/ideas"),
            },
            {
                id: "act-engage",
                group: "Quick Actions",
                title: "AI Studio & Auto-Engage",
                subtitle: "Create post-linked reply rules and browse AI history",
                keywords: "auto engage rules reply comments ai studio",
                icon: <SparklesIcon className="size-4 text-[#0f6896]" />,
                onSelect: () => go("/dashboard/ai-studio"),
            },
            {
                id: "act-analytics",
                group: "Quick Actions",
                title: "View Analytics",
                subtitle: "Channel reach, publishing volume, and queue reliability",
                keywords: "analytics metrics stats reach charts",
                icon: <BarChart3Icon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/analytics"),
            },
            {
                id: "act-accounts",
                group: "Quick Actions",
                title: "Manage Social Accounts",
                subtitle: "Connect Instagram, X, LinkedIn, or Facebook",
                keywords: "connect channel oauth accounts social",
                icon: <Share2Icon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/accounts"),
            },
            {
                id: "act-activity",
                group: "Quick Actions",
                title: "Activity Log",
                subtitle: "Recent publishing runs, AI drafts, and workspace events",
                keywords: "activity log history audit events",
                icon: <ActivityIcon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/activity"),
            },
            {
                id: "act-settings",
                group: "Quick Actions",
                title: "Profile, Brand Voice & Billing",
                subtitle: "Update Brand Voice DNA, topic bank, or plan",
                keywords: "settings profile brand voice dna billing plan timezone",
                icon: <SettingsIcon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard/settings"),
            },
            {
                id: "act-home",
                group: "Quick Actions",
                title: "Go to Dashboard Home",
                subtitle: "Overview, weekly consistency, and upcoming queue",
                keywords: "home overview dashboard",
                icon: <LayoutDashboardIcon className="size-4 text-[#3d4e5c]" />,
                onSelect: () => go("/dashboard"),
            },
        ];

        const channelItems: PaletteItem[] = accounts.map((acc) => ({
            id: `ch-${acc.id}`,
            group: "Channels",
            title: acc.handle,
            subtitle: `Filter Publish Queue to ${acc.platform}`,
            keywords: `${acc.platform} ${acc.handle} ${acc.display_name} channel`,
            icon: <PlatformIconTile platform={acc.platform} size="xs" />,
            onSelect: () => go(`/dashboard/posts?channel=${acc.platform}`),
        }));

        const postItems: PaletteItem[] = posts.map((post) => ({
            id: `post-${post.id}`,
            group: "Recent Posts",
            title: summarize(post.content, 58),
            subtitle: `${post.status.charAt(0).toUpperCase() + post.status.slice(1)} · ${post.platforms.join(", ")} · Open Auto-Engage`,
            keywords: `${post.content} ${post.platforms.join(" ")} ${post.status}`,
            icon: <ZapIcon className="size-3.5 text-[#0f6896]" />,
            onSelect: () =>
                go(`/dashboard/ai-studio?postId=${post.id}&platform=${post.platforms[0] || "instagram"}`),
        }));

        const ideaItems: PaletteItem[] = ideas.map((idea) => ({
            id: `idea-${idea.id}`,
            group: "Ideas",
            title: idea.title,
            subtitle: idea.body ? summarize(idea.body, 54) : "Open idea in Compose",
            keywords: `${idea.title} ${idea.body || ""} ${idea.tag || ""}`,
            icon: <FileTextIcon className="size-3.5 text-[#5e7180]" />,
            onSelect: () =>
                go("/dashboard/create", {
                    content: idea.body ? `${idea.title}\n\n${idea.body}` : idea.title,
                }),
        }));

        const q = query.trim().toLowerCase();
        const combined = [...quickActions, ...channelItems, ...postItems, ...ideaItems];
        const filtered = q
            ? combined.filter(
                  (item) =>
                      item.title.toLowerCase().includes(q) ||
                      (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
                      (item.keywords && item.keywords.toLowerCase().includes(q))
              )
            : [...quickActions.slice(0, 6), ...channelItems.slice(0, 4), ...postItems.slice(0, 3)];

        if (query.trim().length >= 3) {
            const rawIdea = query.trim();
            filtered.push({
                id: "capture-idea",
                group: "Capture",
                title: `Save idea: "${summarize(rawIdea, 48)}"`,
                subtitle: "Add straight to your Ideas Board without leaving this page",
                icon: <PlusIcon className="size-4 text-[#0f6896]" />,
                onSelect: async () => {
                    if (savingIdea) return;
                    setSavingIdea(true);
                    try {
                        await api.createIdea({ title: rawIdea, tag: "Quick Note" });
                        window.dispatchEvent(new Event("postrelay:workspace-refresh"));
                        toast.success("Idea saved to your Ideas Board.");
                        onClose();
                    } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Could not save idea");
                    } finally {
                        setSavingIdea(false);
                    }
                },
            });
        }

        return filtered;
    }, [accounts, posts, ideas, query, navigate, onClose, savingIdea]);

    const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
            } else if (e.key === "Enter" && items[safeIndex]) {
                e.preventDefault();
                void items[safeIndex].onSelect();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [open, items, safeIndex, onClose]);

    if (!open) return null;

    const grouped = items.reduce<Array<{ group: PaletteItem["group"]; entries: Array<{ item: PaletteItem; index: number }> }>>(
        (acc, item, index) => {
            let bucket = acc.find((g) => g.group === item.group);
            if (!bucket) {
                bucket = { group: item.group, entries: [] };
                acc.push(bucket);
            }
            bucket.entries.push({ item, index });
            return acc;
        },
        []
    );

    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#162633]/35 backdrop-blur-xs"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Quick command menu"
                className="w-full max-w-xl rounded-2xl bg-white border border-[#dce6ee] shadow-[0_24px_70px_-20px_rgba(22,38,51,0.32)] overflow-hidden"
            >
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#e8eff4]">
                    <SearchIcon className="size-4 text-[#647888] shrink-0" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setActiveIndex(0);
                        }}
                        placeholder="Jump to a page, search posts or ideas, or type a new idea..."
                        className="flex-1 bg-transparent text-sm text-[#162633] placeholder:text-[#8ea1b0] focus:outline-none"
                    />
                    <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-[#6c8090] bg-[#f3f7fa] border border-[#dce6ee] rounded-md">
                        ESC
                    </kbd>
                </div>

                <div className="max-h-[54vh] overflow-y-auto py-2">
                    {grouped.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#647888]">
                            No matches found. Keep typing to save it as a quick idea.
                        </div>
                    ) : (
                        grouped.map((section) => (
                            <div key={section.group} className="mb-1.5 last:mb-0">
                                <div className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c92a2]">
                                    {section.group}
                                </div>
                                {section.entries.map(({ item, index }) => {
                                    const active = index === safeIndex;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onMouseEnter={() => setActiveIndex(index)}
                                            onClick={() => void item.onSelect()}
                                            className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors ${
                                                active ? "bg-[#edf6fb]" : "hover:bg-[#f6f9fb]"
                                            }`}
                                        >
                                            <span className="size-7 rounded-lg bg-[#f4f8fb] border border-[#e3edf4] flex items-center justify-center shrink-0">
                                                {item.icon}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-[13px] font-medium text-[#162633] truncate">
                                                    {item.title}
                                                </div>
                                                {item.subtitle && (
                                                    <div className="text-[11px] text-[#647888] truncate">
                                                        {item.subtitle}
                                                    </div>
                                                )}
                                            </div>
                                            {active && (
                                                <ArrowRightIcon className="size-3.5 text-[#0f6896] shrink-0" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ))
                    )}
                </div>

                <div className="px-4 py-2.5 bg-[#fafcfd] border-t border-[#e8eff4] flex items-center justify-between text-[11px] text-[#7c92a2]">
                    <div className="flex items-center gap-3">
                        <span>
                            <kbd className="px-1 py-0.5 rounded bg-white border border-[#dce6ee] text-[10px] text-[#4b6070]">
                                ↑↓
                            </kbd>{" "}
                            navigate
                        </span>
                        <span>
                            <kbd className="px-1 py-0.5 rounded bg-white border border-[#dce6ee] text-[10px] text-[#4b6070]">
                                ↵
                            </kbd>{" "}
                            select
                        </span>
                    </div>
                    <span>PostRelay Command</span>
                </div>
            </div>
        </div>
    );
}
