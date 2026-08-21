"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A thin progress bar across the top of the app during navigation.
 *
 * Next streams each route in, so a click can feel unacknowledged for a
 * beat on a slow connection. This starts the moment an internal link is
 * clicked and finishes when the new URL lands, which is what makes tab
 * switching feel instant even when the data is still arriving.
 *
 * The bar never blocks anything: it is pointer-events-none, cleans up all
 * its timers, and has a hard safety timeout so it can never get stuck on
 * screen if a navigation is cancelled.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const start = useCallback(() => {
    clearTimers();
    setState("running");
    // Safety net: never leave the bar running if navigation never completes.
    timers.current.push(setTimeout(() => setState("idle"), 8000));
  }, [clearTimers]);

  // Start on any click that will actually navigate within the app.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page, only the hash differs — no navigation to report.
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }

      start();
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [start]);

  // Finish whenever the URL actually changes.
  useEffect(() => {
    setState((current) => (current === "running" ? "done" : current));
    const timer = setTimeout(() => setState("idle"), 420);
    timers.current.push(timer);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  useEffect(() => clearTimers, [clearTimers]);

  if (state === "idle") return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden"
      aria-hidden
    >
      <div
        className="h-full origin-left"
        style={{
          backgroundColor: "rgb(var(--primary))",
          boxShadow: "0 0 12px rgb(var(--primary) / 0.8)",
          // Creeps to 70% while loading, then snaps to full on arrival.
          transform: state === "done" ? "scaleX(1)" : "scaleX(0.7)",
          opacity: state === "done" ? 0 : 1,
          transition:
            state === "done"
              ? "transform 200ms var(--ease-out), opacity 260ms 160ms var(--ease-out)"
              : "transform 1600ms var(--ease-out)",
        }}
      />
    </div>
  );
}
