import type { CSSProperties } from "react";

/**
 * Feeds a list index to the CSS `.stagger` utility, which turns it into an
 * animation delay. Kept in one place so lists across the app cascade at the
 * same rhythm.
 */
export function stagger(index: number): CSSProperties {
  return { "--i": index } as CSSProperties;
}

/** Same idea, for an element that should start after a fixed beat. */
export function delay(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms` };
}
