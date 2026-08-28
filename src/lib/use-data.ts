"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Data loading, and the signal that says it went stale.
 *
 * With a server there was a cache to revalidate and every screen picked up
 * a change for free. Here a write and the screens showing its effects are
 * just objects in one browser, so `bumpData()` after a successful write
 * tells every mounted `useData` to ask again. It is the same idea as
 * `revalidatePath`, minus the server.
 */
type Listener = () => void;
const listeners = new Set<Listener>();
let revision = 0;

export function bumpData(): void {
  revision += 1;
  listeners.forEach((listen) => listen());
}

export type DataState<T> = {
  data: T | null;
  error: string | null;
  /** True only on the first load, so a refresh does not blank the screen. */
  loading: boolean;
  reload: () => void;
};

export function useData<T>(
  load: () => Promise<T>,
  deps: unknown[] = [],
): DataState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(revision);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  // Re-run when anything writes, wherever it happened.
  useEffect(() => {
    const listen = () => setTick(revision);
    listeners.add(listen);
    return () => {
      listeners.delete(listen);
    };
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const next = await load();
        if (!live) return;
        setData(next);
        setError(null);
      } catch (caught) {
        if (!live) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not load that. Check your connection.",
        );
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // `load` is rebuilt every render, so the caller's deps decide this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  return { data, error, loading, reload };
}
