import { PLATFORMS } from "@/config/platforms";

const PLATFORM_STYLES: Record<string, string> = {
    twitter: "bg-slate-900 text-white",
    linkedin: "bg-sky-700 text-white",
    facebook: "bg-blue-600 text-white",
    instagram: "bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 text-white",
};

function getPlatformMeta(id: string) {
    return PLATFORMS.find((p) => p.id === id) || PLATFORMS[0];
}

export function PlatformBadge({ platform, size = "sm" }: { platform: string; size?: "xs" | "sm" }) {
    const meta = getPlatformMeta(platform);
    const Icon = meta.icon;
    const colorClass = PLATFORM_STYLES[platform] || "bg-slate-700 text-white";

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full font-medium ${colorClass} ${
                size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
            }`}
        >
            <Icon className={size === "xs" ? "size-3" : "size-3.5"} />
            <span>{meta.name.split(" /")[0]}</span>
        </span>
    );
}
