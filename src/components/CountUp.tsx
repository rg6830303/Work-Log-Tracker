"use client";

import { useEffect, useRef, useState } from "react";
import { hoursNumber, money } from "@/lib/format";

/**
 * How the in-flight number is rendered. This is a plain string rather than
 * a formatter function because the value crosses the server/client
 * boundary — React can only serialise data, not functions.
 */
export type CountFormat = "money" | "hours";

const FORMATTERS: Record<CountFormat, (n: number) => string> = {
  money,
  hours: hoursNumber,
};

/**
 * Counts a number up on mount.
 *
 * Runs on requestAnimationFrame and only ever writes text, never layout —
 * paired with `.nums` (tabular figures) the box never changes width, so a
 * row of these cannot shove the page around while they run.
 *
 * Honours `prefers-reduced-motion` by rendering the final value straight
 * away, and skips zero, where an animation would just look like flicker.
 */
export function CountUp({
  value,
  format,
  durationMs = 900,
  className,
}: {
  value: number;
  format: CountFormat;
  durationMs?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || value === 0) {
      setDisplay(value);
      return;
    }

    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // Ease-out cubic: fast off the mark, settles gently.
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(value * eased);

      if (t < 1) {
        frameRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [value, durationMs]);

  return <span className={className}>{FORMATTERS[format](display)}</span>;
}
