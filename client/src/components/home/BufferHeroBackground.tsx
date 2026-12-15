import { useEffect, useRef } from "react";
import {
    SiBluesky,
    SiClaude,
    SiDropbox,
    SiFacebook,
    SiInstagram,
    SiNotion,
    SiPinterest,
    SiThreads,
    SiTiktok,
    SiX,
    SiYoutube,
    SiZapier,
} from "@icons-pack/react-simple-icons";

function CanvaStyleIcon() {
    return (
        <svg viewBox="0 0 40 40" className="size-6 sm:size-7 xl:size-8">
            <defs>
                <linearGradient id="canva-g" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#00C4CC" />
                    <stop offset="55%" stopColor="#5A5DF0" />
                    <stop offset="100%" stopColor="#8B3DFF" />
                </linearGradient>
            </defs>
            <circle cx="20" cy="20" r="16" fill="url(#canva-g)" />
            <text
                x="20"
                y="25.5"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="16"
                fontStyle="italic"
                fontWeight="700"
                fontFamily="Georgia, serif"
            >
                C
            </text>
        </svg>
    );
}

function LinkedInBrandIcon() {
    return (
        <svg viewBox="0 0 24 24" className="size-5 sm:size-6 xl:size-7" fill="#2967b3">
            <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
    );
}

function CloudDriveIcon() {
    return (
        <svg viewBox="0 0 32 32" className="size-6 sm:size-7 xl:size-8" fill="none">
            <path
                d="M11.6 22.5h11.1a4.8 4.8 0 0 0 1.3-9.42 6.8 6.8 0 0 0-12.7-1.6A5.2 5.2 0 0 0 11.6 22.5Z"
                fill="#28A8EA"
            />
            <path
                d="M11.4 22.5h9.2a3.8 3.8 0 0 0 1.4-7.34 5.5 5.5 0 0 0-9.6-1.46 4.4 4.4 0 0 0-1 8.8Z"
                fill="#0078D4"
                opacity="0.85"
            />
        </svg>
    );
}

function GoogleDriveColorIcon() {
    return (
        <svg viewBox="0 0 87.3 78" className="size-5 sm:size-6 xl:size-7">
            <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
            <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
            <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
            <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
            <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
            <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
        </svg>
    );
}

function GeminiAiIcon() {
    return (
        <svg viewBox="0 0 28 28" className="size-5 sm:size-6 xl:size-7" fill="none">
            <path
                d="M14 2C14.8 9.2 18.8 13.2 26 14C18.8 14.8 14.8 18.8 14 26C13.2 18.8 9.2 14.8 2 14C9.2 13.2 13.2 9.2 14 2Z"
                fill="#162633"
            />
        </svg>
    );
}

interface GridTileSpec {
    id: string;
    side: "leading" | "trailing";
    kind: "integration" | "channel";
    /** Desktop (>= 1024px) grid coords */
    colLg: number;
    rowLg: number;
    /** Tablet (640px - 1023px) grid coords */
    colSm?: number;
    rowSm?: number;
    /** Small mobile (< 640px) grid coords: frames top & bottom without covering text */
    colXs?: number;
    rowXs?: number;
    render: () => React.ReactNode;
}

const GRID_TILES: GridTileSpec[] = [
    // Leading (left half, direction: rtl, col 1 is closest to horizontal center)
    { id: "canva", side: "leading", kind: "integration", colLg: 12, rowLg: 1, colSm: 7, rowSm: 1, render: () => <CanvaStyleIcon /> },
    { id: "x", side: "leading", kind: "channel", colLg: 7, rowLg: 1, colSm: 4, rowSm: 1, colXs: 2, rowXs: 1, render: () => <SiX className="size-5 sm:size-6 xl:size-7" color="#000000" /> },
    { id: "youtube", side: "leading", kind: "channel", colLg: 12, rowLg: 3, colSm: 7, rowSm: 3, colXs: 4, rowXs: 1, render: () => <SiYoutube className="size-5.5 sm:size-6.5 xl:size-7.5" color="#FF0000" /> },
    { id: "claude", side: "leading", kind: "integration", colLg: 9, rowLg: 5, render: () => <SiClaude className="size-5 sm:size-6 xl:size-7" color="#D97757" /> },
    { id: "linkedin", side: "leading", kind: "channel", colLg: 11, rowLg: 6, colSm: 7, rowSm: 7, colXs: 4, rowXs: 13, render: () => <LinkedInBrandIcon /> },
    { id: "onedrive", side: "leading", kind: "integration", colLg: 9, rowLg: 7, render: () => <CloudDriveIcon /> },
    { id: "gdrive", side: "leading", kind: "integration", colLg: 13, rowLg: 10, colSm: 6, rowSm: 10, render: () => <GoogleDriveColorIcon /> },
    { id: "instagram", side: "leading", kind: "channel", colLg: 8, rowLg: 10, colSm: 4, rowSm: 11, colXs: 3, rowXs: 12, render: () => <SiInstagram className="size-5.5 sm:size-6.5 xl:size-7.5" color="#ED0274" /> },
    { id: "tiktok", side: "leading", kind: "channel", colLg: 3, rowLg: 11, colSm: 2, rowSm: 12, colXs: 1, rowXs: 13, render: () => <SiTiktok className="size-5 sm:size-6 xl:size-7" color="#000000" /> },

    // Trailing (right half, direction: ltr, col 1 is closest to horizontal center)
    { id: "bluesky", side: "trailing", kind: "channel", colLg: 8, rowLg: 1, colSm: 4, rowSm: 1, colXs: 2, rowXs: 1, render: () => <SiBluesky className="size-5.5 sm:size-6.5 xl:size-7.5" color="#1083FE" /> },
    { id: "notion", side: "trailing", kind: "integration", colLg: 9, rowLg: 3, render: () => <SiNotion className="size-5 sm:size-6 xl:size-7" color="#2F3437" /> },
    { id: "pinterest", side: "trailing", kind: "channel", colLg: 12, rowLg: 3, colSm: 7, rowSm: 2, colXs: 4, rowXs: 1, render: () => <SiPinterest className="size-5.5 sm:size-6.5 xl:size-7.5" color="#E60022" /> },
    { id: "threads", side: "trailing", kind: "channel", colLg: 9, rowLg: 6, colSm: 7, rowSm: 7, render: () => <SiThreads className="size-5.5 sm:size-6.5 xl:size-7.5" color="#000000" /> },
    { id: "ai", side: "trailing", kind: "integration", colLg: 13, rowLg: 6, render: () => <GeminiAiIcon /> },
    { id: "facebook", side: "trailing", kind: "channel", colLg: 11, rowLg: 8, colSm: 6, rowSm: 10, colXs: 3, rowXs: 12, render: () => <SiFacebook className="size-5.5 sm:size-6.5 xl:size-7.5" color="#1876F2" /> },
    { id: "dropbox", side: "trailing", kind: "integration", colLg: 2, rowLg: 11, colSm: 2, rowSm: 12, colXs: 1, rowXs: 13, render: () => <SiDropbox className="size-5.5 sm:size-6.5 xl:size-7.5" color="#0061FF" /> },
    { id: "zapier", side: "trailing", kind: "integration", colLg: 12, rowLg: 11, colSm: 5, rowSm: 11, colXs: 4, rowXs: 13, render: () => <SiZapier className="size-5.5 sm:size-6.5 xl:size-7.5" color="#FF4A00" /> },
];

interface SpringState {
    x: number;
    y: number;
    vx: number;
    vy: number;
}

const ACTIVATION_RADIUS = 400;
const MAX_PULL_PX = 35;
const PULL_STRENGTH = 0.098;
const SPRING_STIFFNESS = 28;
const SPRING_DAMPING = 11;

export default function BufferHeroBackground() {
    const tileRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const springsRef = useRef<Map<string, SpringState>>(new Map());

    useEffect(() => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion) return;

        let pointerX: number | null = null;
        let pointerY: number | null = null;
        let rafId: number | null = null;
        let lastTime = performance.now();

        const step = (now: number) => {
            const dt = Math.min((now - lastTime) / 1000, 0.04);
            lastTime = now;
            let anyMoving = false;

            tileRefs.current.forEach((el, id) => {
                if (el.offsetParent === null) return;

                let state = springsRef.current.get(id);
                if (!state) {
                    state = { x: 0, y: 0, vx: 0, vy: 0 };
                    springsRef.current.set(id, state);
                }

                let targetX = 0;
                let targetY = 0;

                if (pointerX !== null && pointerY !== null) {
                    const rect = el.getBoundingClientRect();
                    const restCenterX = rect.left + rect.width / 2 - state.x;
                    const restCenterY = rect.top + rect.height / 2 - state.y;

                    const dx = pointerX - restCenterX;
                    const dy = pointerY - restCenterY;
                    const dist = Math.hypot(dx, dy);

                    if (dist > 0.5 && dist < ACTIVATION_RADIUS) {
                        const pull = Math.min(dist * PULL_STRENGTH, MAX_PULL_PX);
                        targetX = (dx / dist) * pull;
                        targetY = (dy / dist) * pull;
                    }
                }

                const ax = (targetX - state.x) * SPRING_STIFFNESS - state.vx * SPRING_DAMPING;
                const ay = (targetY - state.y) * SPRING_STIFFNESS - state.vy * SPRING_DAMPING;

                state.vx += ax * dt;
                state.vy += ay * dt;
                state.x += state.vx * dt;
                state.y += state.vy * dt;

                if (
                    Math.abs(targetX - state.x) > 0.02 ||
                    Math.abs(targetY - state.y) > 0.02 ||
                    Math.abs(state.vx) > 0.02 ||
                    Math.abs(state.vy) > 0.02
                ) {
                    anyMoving = true;
                    el.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0)`;
                } else if (state.x !== 0 || state.y !== 0) {
                    state.x = targetX;
                    state.y = targetY;
                    state.vx = 0;
                    state.vy = 0;
                    el.style.transform =
                        targetX === 0 && targetY === 0
                            ? "none"
                            : `translate3d(${targetX.toFixed(2)}px, ${targetY.toFixed(2)}px, 0)`;
                }
            });

            if (anyMoving) {
                rafId = requestAnimationFrame(step);
            } else {
                rafId = null;
            }
        };

        const wake = () => {
            if (rafId === null) {
                lastTime = performance.now();
                rafId = requestAnimationFrame(step);
            }
        };

        const onPointerMove = (e: PointerEvent) => {
            pointerX = e.clientX;
            pointerY = e.clientY;
            wake();
        };

        const onScroll = () => {
            if (pointerX !== null && pointerY !== null) {
                wake();
            }
        };

        const onLeave = () => {
            pointerX = null;
            pointerY = null;
            wake();
        };

        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("scroll", onScroll, { passive: true });
        document.documentElement.addEventListener("mouseleave", onLeave);

        return () => {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("scroll", onScroll);
            document.documentElement.removeEventListener("mouseleave", onLeave);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, []);

    const leadingTiles = GRID_TILES.filter((t) => t.side === "leading");
    const trailingTiles = GRID_TILES.filter((t) => t.side === "trailing");

    const renderTile = (tile: GridTileSpec) => {
        const opacityClass = tile.kind === "integration" ? "opacity-60" : "opacity-75";
        const visibilityClass =
            tile.colXs !== undefined
                ? "block"
                : tile.colSm !== undefined
                  ? "hidden sm:block"
                  : "hidden lg:block";

        return (
            <div
                key={tile.id}
                style={
                    {
                        "--col-lg": tile.colLg,
                        "--row-lg": tile.rowLg,
                        ...(tile.colSm !== undefined ? { "--col-sm": tile.colSm } : {}),
                        ...(tile.rowSm !== undefined ? { "--row-sm": tile.rowSm } : {}),
                        ...(tile.colXs !== undefined ? { "--col-xs": tile.colXs } : {}),
                        ...(tile.rowXs !== undefined ? { "--row-xs": tile.rowXs } : {}),
                    } as React.CSSProperties
                }
                className={`hero-tile-slot ${visibilityClass}`}
            >
                <div
                    ref={(node) => {
                        if (node) tileRefs.current.set(tile.id, node);
                        else tileRefs.current.delete(tile.id);
                    }}
                    className={`hero-tile-box ${opacityClass} flex items-center justify-center will-change-transform`}
                >
                    {tile.render()}
                </div>
            </div>
        );
    };

    return (
        <div
            aria-hidden="true"
            className="hero-grid-shell pointer-events-none absolute inset-0 py-3 sm:py-4 grid grid-cols-2 grid-rows-1 overflow-hidden select-none"
            dir="ltr"
        >
            {/* Leading (left) symmetric half */}
            <div className="hero-grid-half hero-grid-leading">{leadingTiles.map(renderTile)}</div>

            {/* Trailing (right) symmetric half */}
            <div className="hero-grid-half hero-grid-trailing">{trailingTiles.map(renderTile)}</div>
        </div>
    );
}
