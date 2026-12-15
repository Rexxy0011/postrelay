import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightIcon, BellIcon } from "lucide-react";
import { api, type ActivityItem } from "@/services/api";

function timeAgo(iso: string): string {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

function eventDotColor(actionType: string): string {
    if (actionType.includes("PUBLISHED") || actionType.includes("PLAN")) return "bg-emerald-500";
    if (actionType.includes("FAILED")) return "bg-rose-500";
    if (actionType.includes("AI") || actionType.includes("PREFLIGHT") || actionType.includes("REMIX")) {
        return "bg-[#0f6896]";
    }
    return "bg-[#7c92a2]";
}

export function NavbarActivityMenu() {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<ActivityItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [lastSeenId, setLastSeenId] = useState<string | null>(() => {
        try {
            return localStorage.getItem("postrelay_last_seen_activity");
        } catch {
            return null;
        }
    });
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let active = true;
        const fetchRecent = () => {
            api.getActivity(6)
                .then((res) => {
                    if (active) setItems(res.activities);
                })
                .catch(() => {});
        };
        fetchRecent();
        window.addEventListener("postrelay:workspace-refresh", fetchRecent);
        return () => {
            active = false;
            window.removeEventListener("postrelay:workspace-refresh", fetchRecent);
        };
    }, []);

    const loadRecent = () => {
        setLoading(true);
        api.getActivity(6)
            .then((res) => setItems(res.activities))
            .catch(() => {})
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        if (!open) return;
        const onClick = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onClick);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onClick);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    const latestId = items[0]?.id ?? null;
    const hasUnread = Boolean(latestId && latestId !== lastSeenId);

    const handleToggle = () => {
        const next = !open;
        setOpen(next);
        if (next) {
            loadRecent();
            if (latestId) {
                setLastSeenId(latestId);
                try {
                    localStorage.setItem("postrelay_last_seen_activity", latestId);
                } catch {
                    // ignore storage errors
                }
            }
        }
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={handleToggle}
                aria-label="Workspace notifications"
                aria-expanded={open}
                className={`relative size-9 rounded-xl border flex items-center justify-center transition-colors ${
                    open
                        ? "bg-[#edf6fb] border-[#b7d0e2] text-[#0f6896]"
                        : "bg-[#f4f8fb] border-[#dce6ee] text-[#4b6070] hover:bg-white hover:border-[#b7d0e2] hover:text-[#162633]"
                }`}
            >
                <BellIcon className="size-4" />
                {hasUnread && (
                    <span className="absolute top-2 right-2 size-1.5 rounded-full bg-[#0f6896] ring-2 ring-[#fbfdfe]" />
                )}
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-80 sm:w-90 rounded-2xl bg-white border border-[#dce6ee] shadow-[0_20px_50px_-18px_rgba(22,38,51,0.22)] overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[#e8eff4] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#162633]">Recent Activity</span>
                        <span className="text-[11px] text-[#7c92a2]">Live feed</span>
                    </div>

                    <div className="divide-y divide-[#eef3f7] max-h-80 overflow-y-auto">
                        {loading && items.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-[#647888]">Loading activity...</div>
                        ) : items.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-[#647888]">
                                No workspace activity yet.
                            </div>
                        ) : (
                            items.map((item) => (
                                <div key={item.id} className="px-4 py-3 flex items-start gap-2.5 hover:bg-[#f8fbfd]">
                                    <span
                                        className={`mt-1.5 size-1.5 rounded-full shrink-0 ${eventDotColor(item.actionType)}`}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs text-[#162633] leading-snug">{item.description}</p>
                                        <span className="text-[10px] text-[#7c92a2] mt-0.5 block">
                                            {timeAgo(item.createdAt)}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <Link
                        to="/dashboard/activity"
                        onClick={() => setOpen(false)}
                        className="px-4 py-2.5 bg-[#fafcfd] border-t border-[#e8eff4] flex items-center justify-between text-xs font-medium text-[#0f6896] hover:text-[#162633] transition-colors"
                    >
                        <span>View full activity log</span>
                        <ArrowRightIcon className="size-3.5" />
                    </Link>
                </div>
            )}
        </div>
    );
}
