import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export function ScrollManager() {
    const { pathname, hash } = useLocation();
    const prevPathRef = useRef(pathname);

    useEffect(() => {
        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

        if (hash) {
            const targetId = hash.slice(1);
            let frame = 0;
            let tries = 0;

            const scrollToTarget = () => {
                const el = document.getElementById(targetId);
                if (el) {
                    el.scrollIntoView({ behavior, block: "start" });
                    return;
                }
                if (tries < 12) {
                    tries += 1;
                    frame = requestAnimationFrame(scrollToTarget);
                }
            };

            frame = requestAnimationFrame(scrollToTarget);
            prevPathRef.current = pathname;
            return () => cancelAnimationFrame(frame);
        }

        if (prevPathRef.current !== pathname) {
            window.scrollTo({ top: 0, left: 0, behavior });
            prevPathRef.current = pathname;
        }
    }, [pathname, hash]);

    return null;
}
