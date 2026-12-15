import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    LightbulbIcon,
    PlusIcon,
    SendIcon,
    SparklesIcon,
    TagIcon,
    Trash2Icon,
} from "lucide-react";
import { api, type IdeaItem } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { CustomSelect } from "@/components/ui/CustomSelect";

const COLUMNS: Array<{ id: IdeaItem["status"]; title: string; subtitle: string }> = [
    { id: "unassigned", title: "Unassigned", subtitle: "Raw hooks & quick captures" },
    { id: "todo", title: "In Progress", subtitle: "Shaping copy & visuals" },
    { id: "ready", title: "Ready to Queue", subtitle: "Graduate straight to Publish" },
];

const TAGS = ["Tips", "Launch", "Story", "Product", "General"];

export default function Ideas() {
    const navigate = useNavigate();
    const { setUser } = useAuth();
    const [ideas, setIdeas] = useState<IdeaItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [tag, setTag] = useState("Tips");
    const [creating, setCreating] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [expandingId, setExpandingId] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        api.getIdeas()
            .then((res) => {
                if (active) setIdeas(res.ideas);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        setCreating(true);
        try {
            const { idea } = await api.createIdea({ title: title.trim(), body: body.trim(), tag, status: "unassigned" });
            setIdeas((prev) => [idea, ...prev]);
            setTitle("");
            setBody("");
            toast.success("Idea saved to your board.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not save idea.");
        } finally {
            setCreating(false);
        }
    };

    const handleMove = async (idea: IdeaItem, direction: -1 | 1) => {
        const order: IdeaItem["status"][] = ["unassigned", "todo", "ready"];
        const nextIdx = order.indexOf(idea.status) + direction;
        if (nextIdx < 0 || nextIdx >= order.length) return;
        const nextStatus = order[nextIdx];
        setBusyId(idea.id);
        try {
            const { idea: updated } = await api.updateIdea(idea.id, { status: nextStatus });
            setIdeas((prev) => prev.map((item) => (item.id === idea.id ? updated : item)));
        } finally {
            setBusyId(null);
        }
    };

    const handleExpandWithAi = async (idea: IdeaItem) => {
        setExpandingId(idea.id);
        try {
            const res = await api.generatePost({
                prompt: `${idea.title}. ${idea.body}`.trim(),
                tone: "Friendly",
                platforms: ["linkedin", "twitter"],
                includeImage: false,
            });
            if (res.user) setUser(res.user);
            const { idea: updated } = await api.updateIdea(idea.id, {
                body: res.generation.content,
                status: "ready",
            });
            setIdeas((prev) => prev.map((item) => (item.id === idea.id ? updated : item)));
            toast.success("Idea expanded into a ready draft.");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not expand idea with AI.");
        } finally {
            setExpandingId(null);
        }
    };

    const handleDelete = async (id: string) => {
        setBusyId(id);
        try {
            await api.deleteIdea(id);
            setIdeas((prev) => prev.filter((item) => item.id !== id));
            toast("Idea removed.");
        } finally {
            setBusyId(null);
        }
    };

    const graduateToComposer = (idea: IdeaItem) => {
        const draftText = idea.body.trim() ? idea.body.trim() : idea.title;
        navigate("/dashboard/create", {
            state: { content: draftText, mediaUrl: idea.mediaUrl },
        });
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0f6896] mb-1">
                        Create Space
                    </div>
                    <h1 className="buffer-heading text-3xl font-semibold">Ideas Board</h1>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Capture rough sparks before assigning a channel, expand them with AI, and graduate straight into your queue.
                    </p>
                </div>
                <span className="text-xs font-medium text-[#5e7180] bg-[#fbfdfe] border border-[#dce6ee] px-3 py-1.5 rounded-full self-start sm:self-end">
                    {`${ideas.length} ${ideas.length === 1 ? "idea" : "ideas"} captured`}
                </span>
            </div>

            {/* Buffer-style Quick Capture Strip */}
            <form
                onSubmit={handleCreate}
                className="bg-[#fbfdfe] rounded-2xl border border-[#dce6ee] p-4 sm:p-5 space-y-3 shadow-xs"
            >
                <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="flex items-center gap-2.5 flex-1 rounded-xl border border-[#dce6ee] bg-[#f3f7fa]/70 px-3.5 py-2.5 focus-within:border-[#0f6896] focus-within:bg-white transition-colors">
                        <LightbulbIcon className="size-4 text-[#0f6896] shrink-0" />
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Capture an idea, hook, or launch note..."
                            className="w-full bg-transparent text-sm text-[#162633] placeholder:text-[#7c92a2] focus:outline-none"
                        />
                    </div>
                    <CustomSelect
                        value={tag}
                        onChange={setTag}
                        ariaLabel="Idea tag"
                        className="sm:w-36 shrink-0"
                        options={TAGS.map((t) => ({
                            value: t,
                            label: t,
                            icon: <TagIcon className="size-3.5" />,
                        }))}
                    />
                    <button
                        type="submit"
                        disabled={creating}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-xs font-semibold px-5 py-2.5 rounded-full transition-colors disabled:opacity-60 shrink-0"
                    >
                        <PlusIcon className="size-3.5" />
                        {creating ? "Saving..." : "Save Idea"}
                    </button>
                </div>
                <textarea
                    rows={2}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Optional notes, bullet points, or draft copy..."
                    className="w-full rounded-xl border border-[#e3ecf2] bg-[#f3f7fa]/50 px-3.5 py-2 text-xs sm:text-sm text-[#3d4e5c] placeholder:text-[#7c92a2] focus:outline-[#0f6896] focus:bg-white transition-colors"
                />
            </form>

            {/* 3-Column Buffer-Style Kanban Board */}
            {loading ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-pulse">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-72 rounded-2xl bg-[#fbfdfe] border border-[#dce6ee]" />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                    {COLUMNS.map((col, colIdx) => {
                        const colIdeas = ideas.filter((i) => i.status === col.id);
                        return (
                            <div
                                key={col.id}
                                className="rounded-2xl bg-[#eaf1f6]/75 border border-[#dce6ee] p-3.5 space-y-3"
                            >
                                <div className="flex items-center justify-between px-1">
                                    <div>
                                        <h2 className="text-sm font-semibold text-[#162633]">{col.title}</h2>
                                        <p className="text-[11px] text-[#5e7180]">{col.subtitle}</p>
                                    </div>
                                    <span className="text-xs font-semibold text-[#0f6896] bg-[#fbfdfe] border border-[#dce6ee] px-2 py-0.5 rounded-full tabular-nums">
                                        {colIdeas.length}
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    {colIdeas.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-[#cbd9e4] bg-[#fbfdfe]/60 py-8 px-4 text-center text-xs text-[#5e7180]">
                                            No ideas in {col.title.toLowerCase()} yet.
                                        </div>
                                    ) : (
                                        colIdeas.map((idea) => (
                                            <div
                                                key={idea.id}
                                                className="bg-[#fbfdfe] rounded-xl border border-[#dce6ee] hover:border-[#8ce0ff] p-4 space-y-3 shadow-xs transition-colors"
                                            >
                                                {idea.mediaUrl && (
                                                    <img
                                                        src={idea.mediaUrl}
                                                        alt=""
                                                        className="w-full h-32 object-cover rounded-lg border border-[#e3ecf2]"
                                                    />
                                                )}

                                                <div className="flex items-start justify-between gap-2">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#edf6fb] text-[#0f6896]">
                                                        {idea.tag}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === idea.id}
                                                        onClick={() => void handleDelete(idea.id)}
                                                        className="text-[#8ba0b0] hover:text-rose-600 transition-colors"
                                                        title="Delete idea"
                                                    >
                                                        <Trash2Icon className="size-3.5" />
                                                    </button>
                                                </div>

                                                <div>
                                                    <h3 className="text-sm font-semibold text-[#162633] leading-snug">
                                                        {idea.title}
                                                    </h3>
                                                    {idea.body && (
                                                        <p className="text-xs text-[#4b6070] mt-1.5 leading-relaxed whitespace-pre-line line-clamp-4">
                                                            {idea.body}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="pt-2.5 border-t border-[#edf2f7] flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1">
                                                        {colIdx > 0 && (
                                                            <button
                                                                type="button"
                                                                disabled={busyId === idea.id}
                                                                onClick={() => void handleMove(idea, -1)}
                                                                className="p-1.5 rounded-lg border border-[#dce6ee] text-[#5e7180] hover:text-[#162633] hover:bg-[#f3f7fa]"
                                                                title="Move left"
                                                            >
                                                                <ArrowLeftIcon className="size-3" />
                                                            </button>
                                                        )}
                                                        {colIdx < COLUMNS.length - 1 && (
                                                            <button
                                                                type="button"
                                                                disabled={busyId === idea.id}
                                                                onClick={() => void handleMove(idea, 1)}
                                                                className="p-1.5 rounded-lg border border-[#dce6ee] text-[#5e7180] hover:text-[#162633] hover:bg-[#f3f7fa]"
                                                                title="Move right"
                                                            >
                                                                <ArrowRightIcon className="size-3" />
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            disabled={expandingId === idea.id}
                                                            onClick={() => void handleExpandWithAi(idea)}
                                                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#f3f7fa] hover:bg-[#edf6fb] text-[#0f6896] transition-colors disabled:opacity-50"
                                                        >
                                                            <SparklesIcon className="size-3" />
                                                            {expandingId === idea.id ? "Shaping..." : "AI Expand"}
                                                        </button>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => graduateToComposer(idea)}
                                                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#162633] hover:bg-[#20374a] text-white transition-colors"
                                                    >
                                                        <SendIcon className="size-2.5" />
                                                        Create Post
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
