"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase, isConfigured } from "@/lib/supabase/browser";

export type SessionState = {
  user: User | null;
  /** True until the stored session has been read back from the device. */
  loading: boolean;
};

/**
 * The signed-in account, read from the session `supabase-js` keeps on the
 * device.
 *
 * The check is asynchronous because on a cold start the token has to be
 * read out of storage and, if it has aged out, refreshed. Rendering the
 * app before that finishes would flash the sign-in screen at somebody who
 * is already signed in — hence `loading`.
 */
export function useSession(): SessionState {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    let live = true;
    const client = supabase();

    client.auth.getSession().then(({ data }) => {
      if (!live) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    // Keeps every screen in step with a sign-out, and with the token
    // being refreshed while the app sits open on a van dashboard.
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!live) return;
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
}

/** Sends anyone without a session to the sign-in screen. */
export function useRequireSession(): SessionState {
  const state = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!state.loading && !state.user) router.replace("/login/");
  }, [state.loading, state.user, router]);

  return state;
}

export async function signOut(): Promise<void> {
  try {
    await supabase().auth.signOut();
  } catch {
    // Already gone as far as the device is concerned.
  }
}
