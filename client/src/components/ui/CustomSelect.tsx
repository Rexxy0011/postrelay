import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

export interface SelectOption<T extends string = string> {
    value: T;
    label: string;
    description?: string;
    icon?: ReactNode;
}

interface CustomSelectProps<T extends string = string> {
    value: T;
    onChange: (value: T) => void;
    options: SelectOption<T>[];
    placeholder?: string;
    className?: string;
    size?: "sm" | "md";
    align?: "left" | "right";
    ariaLabel?: string;
}

export function CustomSelect<T extends string = string>({
    value,
    onChange,
    options,
    placeholder = "Select...",
    className = "",
    size = "md",
    align = "left",
    ariaLabel,
}: CustomSelectProps<T>) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open]);

    const selected = options.find((o) => o.value === value);

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={ariaLabel}
                onClick={() => setOpen((v) => !v)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl border bg-white text-left transition-all outline-none ${
                    open
                        ? "border-[#0f6896] ring-2 ring-[#8ce0ff]/45"
                        : "border-[#d6e2ec] hover:border-[#9ebbd0] hover:bg-[#fafdff]"
                } ${size === "sm" ? "px-3 py-1.5 text-xs" : "px-3.5 py-2.5 text-sm"}`}
            >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    {selected?.icon && <span className="shrink-0 text-[#0f6896]">{selected.icon}</span>}
                    <span className={`truncate font-medium ${selected ? "text-[#162633]" : "text-[#8ea1b0]"}`}>
                        {selected ? selected.label : placeholder}
                    </span>
                </span>
                <ChevronDownIcon
                    className={`size-4 text-[#5e7180] shrink-0 transition-transform duration-200 ${
                        open ? "rotate-180 text-[#0f6896]" : ""
                    }`}
                />
            </button>

            {open && (
                <div
                    role="listbox"
                    className={`absolute z-50 mt-1.5 min-w-full w-max max-w-[280px] rounded-2xl bg-white border border-[#dce6ee] shadow-[0_20px_44px_-14px_rgba(22,38,51,0.22)] p-1.5 max-h-64 overflow-y-auto ${
                        align === "right" ? "right-0" : "left-0"
                    }`}
                >
                    {options.map((opt) => {
                        const isSelected = opt.value === value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                    onChange(opt.value);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                                    isSelected
                                        ? "bg-[#edf6fb] text-[#0f6896]"
                                        : "text-[#162633] hover:bg-[#f3f7fa]"
                                }`}
                            >
                                <span className="flex items-start gap-2.5 min-w-0">
                                    {opt.icon && (
                                        <span
                                            className={`mt-0.5 shrink-0 ${
                                                isSelected ? "text-[#0f6896]" : "text-[#5e7180]"
                                            }`}
                                        >
                                            {opt.icon}
                                        </span>
                                    )}
                                    <span className="min-w-0">
                                        <span className="block text-xs sm:text-sm font-medium leading-snug truncate">
                                            {opt.label}
                                        </span>
                                        {opt.description && (
                                            <span className="block text-[11px] text-[#5e7180] leading-tight mt-0.5">
                                                {opt.description}
                                            </span>
                                        )}
                                    </span>
                                </span>
                                {isSelected && <CheckIcon className="size-3.5 text-[#0f6896] shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
