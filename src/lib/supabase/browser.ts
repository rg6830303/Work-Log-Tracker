"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types";

/**
 * The one Supabase client the app uses.
 *
 * There is no server half any more, so there is no cookie-based session to
 * keep in step: `supabase-js` persists the session in localStorage and
 * refreshes it itself. Inside the APK that localStorage belongs to the
 * WebView and survives the app being closed, which is what keeps you
 * signed in between shifts.
 *
 * The URL and the publishable key are baked in at build time. That is
 * safe and intended — the key identifies the project, it does not grant
 * anything. Every row the app can reach is decided by row-level security
 * against the signed-in user, so a key lifted out of the APK opens
 * nothing that a signed-out browser could not already reach.
 */
const URL_FROM_BUILD = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.NEXT_PUBLIC_log_SUPABASE_URL ??
  ""
).trim();

const KEY_FROM_BUILD = (
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_log_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  ""
).trim();

export const SUPABASE_URL = URL_FROM_BUILD;
export const SUPABASE_ANON_KEY = KEY_FROM_BUILD;

export const isConfigured =
  SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

let cached: SupabaseClient<Database> | null = null;

export function supabase(): SupabaseClient<Database> {
  if (cached) return cached;

  if (!isConfigured) {
    throw new Error(
      "This build has no Supabase credentials. Rebuild with " +
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY set.",
    );
  }

  cached = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Nothing arrives back through a redirect: sign-in is a plain
      // username and password typed into the app.
      detectSessionInUrl: false,
    },
  });

  return cached;
}
