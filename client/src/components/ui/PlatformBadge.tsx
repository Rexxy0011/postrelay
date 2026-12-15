import { PLATFORMS } from "@/config/platforms";

const PLATFORM_STYLES: Record<string, string> = {
    twitter: "bg-[#000000] text-white",
    linkedin: "bg-[#0A66C2] text-white",
    facebook: "bg-[#1877F2] text-white",
    instagram: "bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white",
};

function getPlatformMeta(id: string) {
    return PLATFORMS.find((p) => p.id === id) || PLATFORMS[0];
}

export function PlatformIconTile({
    platform,
    size = "sm",
}: {
    platform: string;
    size?: "xs" | "sm" | "md";
}) {
    const meta = getPlatformMeta(platform);
    const Icon = meta.icon;
    const colorClass = PLATFORM_STYLES[platform] || "bg-slate-700 text-white";
    const boxSize =
        size === "xs"
            ? "size-5 rounded-md"
            : size === "md"
              ? "size-7 rounded-lg"
              : "size-6 rounded-lg";
    const iconSize =
        platform === "twitter"
            ? size === "xs"
                ? "size-2.5"
                : size === "md"
                  ? "size-3.5"
                  : "size-3"
            : size === "xs"
              ? "size-3"
              : size === "md"
                ? "size-4"
                : "size-3.5";

    return (
        <span
            className={`${boxSize} ${colorClass} inline-flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.08)]`}
        >
            <Icon className={iconSize} />
        </span>
    );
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
