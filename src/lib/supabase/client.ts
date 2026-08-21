"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/types";

/**
 * Supabase client for the browser.
 *
 * The credentials are passed in rather than read from `process.env` here.
 * Next.js only exposes variables named `NEXT_PUBLIC_*` to the browser, and
 * the Supabase↔Vercel integration may well have created the key under a
 * prefixed name like `log_SUPABASE_ANON_KEY`, which it will not. Resolving
 * the values on the server and handing them down means the app works
 * whatever the variables are called.
 *
 * Passing the key through the page is safe: it is the public anon key,
 * which ends up in the browser either way. Row-level security, not secrecy
 * of this key, is what protects the data.
 */
export function createSupabaseBrowserClient(url: string, anonKey: string) {
  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured — the page did not supply a URL and key.",
    );
  }
  return createBrowserClient<Database>(url, anonKey);
}
