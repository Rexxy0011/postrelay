import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    CalendarDaysIcon,
    ListIcon,
    SearchIcon,
    SendIcon,
    Trash2Icon,
    PlusIcon,
    ClockIcon,
    AlertTriangleIcon,
    ArrowUpRightIcon,
    CheckCircle2Icon,
    ChevronLeftIcon,
    ChevronRightIcon,
    Edit3Icon,
    LockIcon,
    Repeat2Icon,
    SparklesIcon,
    XIcon,
    ZapIcon,
} from "lucide-react";
import { api, type CalendarGap, type PostItem } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { isPaidPlan } from "@/config/plans";
import { PlatformBadge } from "@/components/ui/PlatformBadge";

const STATUS_TABS = ["all", "scheduled", "published", "draft", "failed"] as const;

const STATUS_BADGE: Record<string, string> = {
    published: "bg-[#d4f7ea] text-[#116b52] border-[#a8e9d2]",
    scheduled: "bg-[#fff0cc] text-[#8a5d07] border-[#f5d78c]",
    draft: "bg-[#e9f0f5] text-[#3d4e5c] border-[#d9e4ec]",
    failed: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function Posts() {
    const { user, setUser } = useAuth();
    const paid = isPaidPlan(user?.plan);
    const [searchParams, setSearchParams] = useSearchParams();
    const activeChannel = searchParams.get("channel") || "all";
    const [posts, setPosts] = useState<PostItem[]>([]);
    const [gaps, setGaps] = useState<CalendarGap[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>(() => {
        const s = searchParams.get("status");
        return s && STATUS_TABS.includes(s as (typeof STATUS_TABS)[number])
            ? (s as (typeof STATUS_TABS)[number])
            : "all";
    });
    const [search, setSearch] = useState("");
    const [view, setView] = useState<"list" | "calendar">(() =>
        searchParams.get("view") === "calendar" ? "calendar" : "list"
    );
    const [busyId, setBusyId] = useState<string | null>(null);
    const [fillingGapKey, setFillingGapKey] = useState<string | null>(null);
    const [editing, setEditing] = useState<PostItem | null>(null);
    const [editContent, setEditContent] = useState("");
    const [editSchedule, setEditSchedule] = useState("");

    const [monthDate, setMonthDate] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [{ posts: list }, { gaps: openGaps }] = await Promise.all([
                api.getPosts({ status: statusFilter, search, channel: activeChannel }),
                api.getPostGaps(7),
            ]);
            setPosts(list);
            setGaps(openGaps);
        } finally {
            setLoading(false);
        }
    }, [statusFilter, search, activeChannel]);

    const groupedByDay = useMemo(() => {
        const groups: Array<{ key: string; label: string; items: PostItem[] }> = [];
        const map = new Map<string, { key: string; label: string; items: PostItem[] }>();
        const today = new Date();
        const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
        const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
        const tomorrowKey = `${tomorrow.getFullYear()}-${tomorrow.getMonth()}-${tomorrow.getDate()}`;

        for (const post of posts) {
            const ref = post.scheduledFor || post.publishedAt || post.createdAt;
            const d = new Date(ref);
            const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
            let label = d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
            if (key === todayKey) label = `Today · ${d.toLocaleDateString([], { month: "short", day: "numeric" })}`;
            else if (key === tomorrowKey)
                label = `Tomorrow · ${d.toLocaleDateString([], { month: "short", day: "numeric" })}`;

            let group = map.get(key);
            if (!group) {
                group = { key, label, items: [] };
                map.set(key, group);
                groups.push(group);
            }
            group.items.push(post);
        }
        return groups;
    }, [posts]);

    useEffect(() => {
        const timer = setTimeout(() => {
            void load();
        }, 180);
        return () => clearTimeout(timer);
    }, [load]);

    const handlePublishNow = async (id: string) => {
        setBusyId(id);
        try {
            await api.publishPostNow(id);
            toast.success("Post published.");
            await load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not publish post.");
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (id: string) => {
        setBusyId(id);
        try {
            await api.deletePost(id);
            setPosts((prev) => prev.filter((p) => p.id !== id));
            toast("Post deleted.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not delete post.");
        } finally {
            setBusyId(null);
        }
    };

    const handleRecycle = async (id: string) => {
        setBusyId(id);
        try {
            await api.recyclePost(id);
            toast.success("Refreshed post queued for recycling.");
            await load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not recycle post.");
        } finally {
            setBusyId(null);
        }
    };

    const handleFillGap = async (gap: CalendarGap) => {
        setFillingGapKey(gap.dateKey);
        try {
            const res = await api.fillCalendarGap({
                dateIso: gap.suggestedIso,
                platforms: ["linkedin", "twitter"],
                mode: "schedule",
            });
            if (res.user) setUser(res.user);
            toast.success(`Calendar Gap Autopilot scheduled "${res.topic}" for ${gap.label}.`);
            await load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not auto-fill calendar gap.");
        } finally {
            setFillingGapKey(null);
        }
    };

    const openEdit = (post: PostItem) => {
        setEditing(post);
        setEditContent(post.content);
        if (post.scheduledFor) {
            const d = new Date(post.scheduledFor);
            const pad = (n: number) => String(n).padStart(2, "0");
            setEditSchedule(
                `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
            );
        } else {
            setEditSchedule("");
        }
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing) return;
        setBusyId(editing.id);
        try {
            await api.updatePost(editing.id, {
                content: editContent,
                scheduledFor: editSchedule ? new Date(editSchedule).toISOString() : null,
                status: editSchedule ? "scheduled" : "draft",
            });
            setEditing(null);
            toast.success("Post updated.");
            await load();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not update post.");
        } finally {
            setBusyId(null);
        }
    };

    const calendarDays = useMemo(() => {
        const year = monthDate.getFullYear();
        const month = monthDate.getMonth();
        const firstDayOfWeek = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: Array<{ date: Date | null; key: string; dayPosts: PostItem[] }> = [];
        for (let i = 0; i < firstDayOfWeek; i++) {
            cells.push({ date: null, key: `empty-${i}`, dayPosts: [] });
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const cellDate = new Date(year, month, d);
            const dayPosts = posts.filter((p) => {
                const ref = p.scheduledFor || p.publishedAt || p.createdAt;
                const pd = new Date(ref);
                return pd.getFullYear() === year && pd.getMonth() === month && pd.getDate() === d;
            });
            cells.push({ date: cellDate, key: `day-${d}`, dayPosts });
        }
        return cells;
    }, [monthDate, posts]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f6896]">
                            Publish
                        </span>
                        {activeChannel !== "all" && (
                            <button
                                type="button"
                                onClick={() => {
                                    const next = new URLSearchParams(searchParams);
                                    next.delete("channel");
                                    setSearchParams(next);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#edf6fb] text-[#0f6896] border border-[#c8e7f6] capitalize hover:bg-[#d5f3ff]"
                            >
                                Channel: {activeChannel}
                                <XIcon className="size-3" />
                            </button>
                        )}
                    </div>
                    <h1 className="buffer-heading text-3xl font-semibold">
                        {activeChannel === "all"
                            ? "Publishing Queue"
                            : `${activeChannel.charAt(0).toUpperCase() + activeChannel.slice(1)} Queue`}
                    </h1>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Manage your day-by-day queue, drafts, sent posts, and monthly content calendar.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-full bg-[#fbfdfe] border border-[#d9e4ec] p-1">
                        <button
                            type="button"
                            onClick={() => setView("list")}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                                view === "list" ? "bg-[#162633] text-white" : "text-[#3d4e5c] hover:text-[#162633]"
                            }`}
                        >
                            <ListIcon className="size-3.5" /> Queue
                        </button>
                        <button
                            type="button"
                            onClick={() => setView("calendar")}
                            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
                                view === "calendar" ? "bg-[#162633] text-white" : "text-[#3d4e5c] hover:text-[#162633]"
                            }`}
                        >
                            <CalendarDaysIcon className="size-3.5" /> Calendar
                        </button>
                    </div>
                    <Link
                        to="/dashboard/create"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] px-4 py-2.5 rounded-full whitespace-nowrap shrink-0"
                    >
                        <PlusIcon className="size-3.5" /> New Post
                    </Link>
                </div>
            </div>

            {/* Buffer-style Posting Time Slots Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#fbfdfe] border border-[#dce6ee] px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#162633]">
                        <ClockIcon className="size-3.5 text-[#0f6896]" />
                        Active queue slots:
                    </span>
                    {["9:00 AM", "12:30 PM", "5:00 PM"].map((slot) => (
                        <span
                            key={slot}
                            className="px-2.5 py-0.5 rounded-full bg-[#f3f7fa] border border-[#dce6ee] text-[#3d4e5c] font-medium"
                        >
                            {slot}
                        </span>
                    ))}
                </div>
                <span className="text-[11px] text-[#5e7180]">Automatic on-time delivery</span>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                    {STATUS_TABS.map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setStatusFilter(tab)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize border transition-colors ${
                                statusFilter === tab
                                    ? "bg-[#8ce0ff] text-[#162633] border-[#64d2ff]"
                                    : "bg-[#fbfdfe] text-[#3d4e5c] border-[#d9e4ec] hover:border-[#8eb0c7]"
                            }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                <div className="relative w-full md:w-72">
                    <SearchIcon className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5e7180]" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search captions or platforms..."
                        className="w-full pl-9 pr-4 py-2 rounded-full bg-[#fbfdfe] border border-[#d9e4ec] text-sm text-[#162633] outline-[#0f6896]"
                    />
                </div>
            </div>

            {/* Calendar Gap Autopilot Strip */}
            {gaps.length > 0 && (
                paid ? (
                    <div className="rounded-2xl bg-linear-to-r from-[#edfaff] to-[#fbfdfe] border border-[#c7ecfc] px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <span className="size-8 rounded-xl bg-[#8ce0ff] text-[#162633] flex items-center justify-center shrink-0">
                                <SparklesIcon className="size-4" />
                            </span>
                            <div>
                                <div className="text-xs font-semibold text-[#162633]">
                                    Calendar Gap Autopilot · {gaps.length} quiet day{gaps.length === 1 ? "" : "s"} in the next 7 days
                                </div>
                                <p className="text-[11px] text-[#5e7180]">
                                    Auto-draft an on-brand post from your Brand Voice DNA for any open date in one click.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {gaps.slice(0, 3).map((gap) => (
                                <button
                                    key={gap.dateKey}
                                    type="button"
                                    disabled={fillingGapKey !== null}
                                    onClick={() => void handleFillGap(gap)}
                                    className="inline-flex items-center gap-1 text-xs font-medium bg-[#fbfdfe] hover:bg-[#8ce0ff] text-[#162633] border border-[#cde6f5] px-3 py-1.5 rounded-full transition-colors disabled:opacity-50"
                                >
                                    <PlusIcon className="size-3 text-[#0f6896]" />
                                    {fillingGapKey === gap.dateKey ? "Drafting..." : `Fill ${gap.label}`}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-2xl bg-[#fbfdfe] border border-[#dce6ee] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <span className="size-8 rounded-xl bg-[#f3f7fa] border border-[#dce6ee] text-[#5e7180] flex items-center justify-center shrink-0">
                                <LockIcon className="size-4" />
                            </span>
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-[#162633]">
                                    <span>
                                        Calendar Gap Autopilot · {gaps.length} quiet day{gaps.length === 1 ? "" : "s"} detected
                                    </span>
                                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#edf6fb] text-[#0f6896]">
                                        Pro
                                    </span>
                                </div>
                                <p className="text-[11px] text-[#5e7180]">
                                    Upgrade to Pro to auto-fill quiet calendar days with Brand Voice DNA drafts.
                                </p>
                            </div>
                        </div>
                        <Link
                            to="/dashboard/settings#billing"
                            className="inline-flex items-center justify-center gap-1 text-xs font-semibold bg-[#162633] hover:bg-[#0f6896] text-white px-3.5 py-2 rounded-full transition-colors whitespace-nowrap shrink-0"
                        >
                            <span>Upgrade to Pro</span>
                            <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                        </Link>
                    </div>
                )
            )}

            {view === "list" ? (
                loading ? (
                    <div className="space-y-3 animate-pulse">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="h-28 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80" />
                        ))}
                    </div>
                ) : posts.length === 0 ? (
                    <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-12 text-center">
                        <p className="text-sm font-medium text-[#162633]">No posts match this filter</p>
                        <p className="text-xs text-[#5e7180] mt-1">Create or schedule a post to see it listed here.</p>
                        <Link
                            to="/dashboard/create"
                            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] px-4 py-2 rounded-full"
                        >
                            <PlusIcon className="size-3.5" /> Create Post
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {groupedByDay.map((group) => (
                            <div key={group.key} className="space-y-3">
                                <div className="flex items-center gap-3">
                                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3d4e5c]">
                                        {group.label}
                                    </h2>
                                    <div className="flex-1 h-px bg-[#dce6ee]" />
                                    <span className="text-[11px] text-[#5e7180]">
                                        {`${group.items.length} ${group.items.length === 1 ? "post" : "posts"}`}
                                    </span>
                                </div>
                                {group.items.map((post) => (
                                    <div
                                        key={post.id}
                                        className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-5 flex flex-col sm:flex-row gap-4 items-start hover:border-[#8ce0ff] transition-colors"
                                    >
                                        {post.mediaUrl && (
                                            <div className="relative w-full sm:w-28 h-40 sm:h-24 rounded-xl overflow-hidden border border-[#d9e4ec] shrink-0">
                                                <img
                                                    src={post.mediaUrl}
                                                    alt=""
                                                    className="w-full h-full object-cover"
                                                />
                                                {(post.mediaUrls?.length ?? 0) > 1 && (
                                                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#162633]/85 text-white text-[10px] font-semibold tabular-nums">
                                                        1 / {post.mediaUrls!.length}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1 space-y-2.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full border capitalize ${
                                                        STATUS_BADGE[post.status] || STATUS_BADGE.draft
                                                    }`}
                                                >
                                                    {post.status === "published" && <CheckCircle2Icon className="size-3" />}
                                                    {post.status === "scheduled" && <ClockIcon className="size-3" />}
                                                    {post.status === "failed" && <AlertTriangleIcon className="size-3" />}
                                                    {post.status}
                                                </span>
                                                {post.platforms.map((pl) => (
                                                    <PlatformBadge key={pl} platform={pl} size="xs" />
                                                ))}
                                                {post.isEvergreen && (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#edf6fb] text-[#0f6896] border border-[#c8e7f6]">
                                                        <Repeat2Icon className="size-3" />
                                                        Evergreen · {post.recycleIntervalDays || 14}d
                                                    </span>
                                                )}
                                                {(post.scheduledFor || post.publishedAt) && (
                                                    <span className="text-xs text-[#5e7180] sm:ml-auto">
                                                        {post.status === "published" ? "Sent " : "Slot "}
                                                        {new Date(post.publishedAt || post.scheduledFor || post.createdAt).toLocaleTimeString(
                                                            [],
                                                            { hour: "2-digit", minute: "2-digit" }
                                                        )}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-sm text-[#162633] whitespace-pre-line line-clamp-3">
                                                {post.content}
                                            </p>

                                            {post.errorMessage && (
                                                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-1.5">
                                                    {post.errorMessage}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                {post.status !== "published" && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(post)}
                                                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#f3f7fa] hover:bg-[#e9f0f5] text-[#162633]"
                                                        >
                                                            <Edit3Icon className="size-3" /> Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={busyId === post.id}
                                                            onClick={() => void handlePublishNow(post.id)}
                                                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#d5f3ff] hover:bg-[#8ce0ff] text-[#0f6896] hover:text-[#162633] disabled:opacity-50"
                                                        >
                                                            <SendIcon className="size-3" />
                                                            {busyId === post.id ? "Publishing..." : "Publish Now"}
                                                        </button>
                                                    </>
                                                )}
                                                {post.status === "published" && (
                                                    paid ? (
                                                        <button
                                                            type="button"
                                                            disabled={busyId === post.id}
                                                            onClick={() => void handleRecycle(post.id)}
                                                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#edf6fb] hover:bg-[#8ce0ff] text-[#0f6896] hover:text-[#162633] disabled:opacity-50 transition-colors"
                                                        >
                                                            <Repeat2Icon className="size-3" />
                                                            {busyId === post.id ? "Refreshing..." : "Refresh & Re-queue"}
                                                        </button>
                                                    ) : (
                                                        <Link
                                                            to="/dashboard/settings#billing"
                                                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#f3f7fa] border border-[#dce6ee] text-[#5e7180] hover:text-[#162633]"
                                                        >
                                                            <LockIcon className="size-3" />
                                                            Evergreen Relay (Pro)
                                                        </Link>
                                                    )
                                                )}
                                                {post.status !== "failed" && (
                                                    <Link
                                                        to={`/dashboard/ai-studio?postId=${post.id}&platform=${post.platforms[0] || "instagram"}`}
                                                        className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#f3f7fa] hover:bg-[#edf6fb] text-[#3d4e5c] hover:text-[#0f6896] border border-[#dce6ee] transition-colors"
                                                    >
                                                        <ZapIcon className="size-3" />
                                                        Auto-Engage
                                                    </Link>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={busyId === post.id}
                                                    onClick={() => void handleDelete(post.id)}
                                                    className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full text-[#5e7180] hover:text-rose-600 hover:bg-rose-50 ml-auto"
                                                >
                                                    <Trash2Icon className="size-3.5" /> Delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                )
            ) : (
                <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="buffer-heading text-xl font-semibold">
                            {monthDate.toLocaleString([], { month: "long", year: "numeric" })}
                        </h2>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1))}
                                className="p-2 rounded-lg border border-[#d9e4ec] hover:bg-[#f3f7fa]"
                            >
                                <ChevronLeftIcon className="size-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const d = new Date();
                                    setMonthDate(new Date(d.getFullYear(), d.getMonth(), 1));
                                }}
                                className="px-3 py-1.5 rounded-lg border border-[#d9e4ec] text-xs font-medium hover:bg-[#f3f7fa]"
                            >
                                Today
                            </button>
                            <button
                                type="button"
                                onClick={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1))}
                                className="p-2 rounded-lg border border-[#d9e4ec] hover:bg-[#f3f7fa]"
                            >
                                <ChevronRightIcon className="size-4" />
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto -mx-2 px-2 pb-1">
                        <div className="min-w-[640px] space-y-2">
                            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[#5e7180] uppercase">
                                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                                    <div key={day} className="py-1">
                                        {day}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-2">
                                {calendarDays.map((cell) => (
                                    <div
                                        key={cell.key}
                                        className={`min-h-24 rounded-xl border p-2 flex flex-col gap-1 ${
                                            cell.date ? "border-[#d9e4ec]/70 bg-[#f3f7fa]/50" : "border-transparent bg-transparent"
                                        }`}
                                    >
                                        {cell.date && (
                                            <>
                                                <span className="text-xs font-semibold text-[#3d4e5c]">{cell.date.getDate()}</span>
                                                <div className="space-y-1 overflow-y-auto max-h-20">
                                                    {cell.dayPosts.map((p) => (
                                                        <button
                                                            key={p.id}
                                                            type="button"
                                                            onClick={() => openEdit(p)}
                                                            className={`w-full text-left text-[10px] px-1.5 py-1 rounded-md truncate border ${
                                                                STATUS_BADGE[p.status] || STATUS_BADGE.draft
                                                            }`}
                                                        >
                                                            {p.content}
                                                        </button>
                                                    ))}
                                                    {cell.dayPosts.length === 0 &&
                                                        (() => {
                                                            const dateKey = `${cell.date.getFullYear()}-${String(
                                                                cell.date.getMonth() + 1
                                                            ).padStart(2, "0")}-${String(cell.date.getDate()).padStart(
                                                                2,
                                                                "0"
                                                            )}`;
                                                            const matchingGap = gaps.find((g) => g.dateKey === dateKey);
                                                            if (!matchingGap) return null;
                                                            return (
                                                                <button
                                                                    type="button"
                                                                    disabled={fillingGapKey !== null}
                                                                    onClick={() => void handleFillGap(matchingGap)}
                                                                    className="w-full text-left text-[10px] font-medium px-1.5 py-1 rounded-md border border-dashed border-[#8eb0c7] text-[#0f6896] hover:bg-[#edfaff] transition-colors"
                                                                >
                                                                    {fillingGapKey === dateKey
                                                                        ? "Drafting..."
                                                                        : "+ Fill with AI"}
                                                                </button>
                                                            );
                                                        })()}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {editing && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162633]/40 backdrop-blur-xs p-4">
                    <form
                        onSubmit={handleSaveEdit}
                        className="bg-[#fbfdfe] rounded-2xl shadow-xl border border-[#d9e4ec] w-full max-w-lg p-6 space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="buffer-heading text-xl font-semibold">Edit Post</h3>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="p-1.5 rounded-lg text-[#5e7180] hover:bg-[#f3f7fa]"
                            >
                                <XIcon className="size-4" />
                            </button>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-[#3d4e5c] mb-1.5">Caption</label>
                            <textarea
                                rows={5}
                                required
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] p-3 text-sm text-[#162633] outline-[#0f6896]"
                            />
                        </div>

                        {editing.status !== "published" && (
                            <div>
                                <label className="block text-xs font-semibold text-[#3d4e5c] mb-1.5">
                                    Scheduled Date & Time (leave blank for draft)
                                </label>
                                <input
                                    type="datetime-local"
                                    value={editSchedule}
                                    onChange={(e) => setEditSchedule(e.target.value)}
                                    className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3 py-2 text-sm text-[#162633] outline-[#0f6896]"
                                />
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="px-4 py-2 rounded-full text-xs font-medium border border-[#d9e4ec] text-[#3d4e5c]"
                            >
                                Cancel
                            </button>
                            {editing.status !== "published" && (
                                <button
                                    type="submit"
                                    disabled={busyId === editing.id}
                                    className="px-5 py-2 rounded-full text-xs font-semibold bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] disabled:opacity-50"
                                >
                                    Save Changes
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
