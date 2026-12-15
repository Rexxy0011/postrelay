import { useEffect, useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { api, type ActivityItem } from "@/services/api";

const FILTERS = [
    { key: "ALL", label: "All Events" },
    { key: "POST_PUBLISHED", label: "Published" },
    { key: "POST_SCHEDULED", label: "Scheduled" },
    { key: "AI_", label: "AI Activity" },
    { key: "ACCOUNT_", label: "Accounts" },
];

export default function Activity() {
    const [items, setItems] = useState<ActivityItem[]>([]);
    const [filter, setFilter] = useState("ALL");
    const [loading, setLoading] = useState(true);

    const load = async () => {
        setLoading(true);
        try {
            const res = await api.getActivity(100);
            setItems(res.activities);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        api.getActivity(100)
            .then((res) => {
                if (active) setItems(res.activities);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const filtered = items.filter((item) => {
        if (filter === "ALL") return true;
        return item.actionType.startsWith(filter);
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="buffer-heading text-3xl font-semibold">Activity Log</h1>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Complete timeline of automated publications, AI generations, and workspace updates.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void load()}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-full bg-[#fbfdfe] border border-[#d9e4ec] text-[#3d4e5c] hover:text-[#162633] self-start"
                >
                    <RefreshCwIcon className="size-3.5" /> Refresh
                </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                    <button
                        key={f.key}
                        type="button"
                        onClick={() => setFilter(f.key)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                            filter === f.key
                                ? "bg-[#8ce0ff] text-[#162633] border-[#64d2ff]"
                                : "bg-[#fbfdfe] text-[#3d4e5c] border-[#d9e4ec] hover:border-[#8eb0c7]"
                        }`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 divide-y divide-[#e9f0f5]">
                {loading ? (
                    <div className="p-8 text-center text-sm text-[#5e7180]">Loading activity...</div>
                ) : filtered.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#5e7180]">No events in this category yet.</div>
                ) : (
                    filtered.map((item) => (
                        <div key={item.id} className="p-4 sm:px-6 flex items-start gap-4">
                            <span
                                className={`mt-1.5 size-2.5 rounded-full shrink-0 ${
                                    item.actionType === "POST_PUBLISHED"
                                        ? "bg-emerald-500"
                                        : item.actionType === "POST_FAILED"
                                          ? "bg-rose-500"
                                          : item.actionType.startsWith("AI_")
                                            ? "bg-violet-500"
                                            : "bg-[#0f6896]"
                                }`}
                            />
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-medium text-[#162633]">{item.description}</p>
                                    <span className="text-xs text-[#5e7180]">
                                        {new Date(item.createdAt).toLocaleString([], {
                                            month: "short",
                                            day: "numeric",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        })}
                                    </span>
                                </div>
                                {item.relatedPostPreview && (
                                    <p className="text-xs text-[#5e7180] mt-1 line-clamp-2 bg-[#f3f7fa] rounded-lg px-3 py-1.5">
                                        "{item.relatedPostPreview}..."
                                    </p>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
