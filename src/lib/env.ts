/**
 * Supabase credentials come from the environment.
 *
 * The Supabase↔Vercel integration lets you choose a prefix for the
 * variables it creates, so the same project can end up with
 * `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_log_SUPABASE_URL` depending on
 * how it was wired up. Rather than demand one spelling, the app checks a
 * list of known names and uses the first one that is set.
 *
 * Every candidate is written out as a literal `process.env.NAME` reference
 * on purpose. Next.js substitutes these at build time — including in Edge
 * middleware — and a computed lookup like `process.env[name]` would not be
 * substituted, so the middleware and the pages could disagree about
 * whether the app is configured. That disagreement is what produces
 * redirect loops and unprotected routes.
 *
 * Values are trimmed: a trailing space or newline picked up while pasting
 * into a dashboard is invisible on screen but produces a URL that never
 * resolves and a key that never validates.
 */

type Candidate = { name: string; value: string | undefined };

const URL_CANDIDATES: Candidate[] = [
  { name: "NEXT_PUBLIC_SUPABASE_URL", value: process.env.NEXT_PUBLIC_SUPABASE_URL },
  { name: "NEXT_PUBLIC_log_SUPABASE_URL", value: process.env.NEXT_PUBLIC_log_SUPABASE_URL },
  { name: "SUPABASE_URL", value: process.env.SUPABASE_URL },
  { name: "log_SUPABASE_URL", value: process.env.log_SUPABASE_URL },
];

const KEY_CANDIDATES: Candidate[] = [
  { name: "NEXT_PUBLIC_SUPABASE_ANON_KEY", value: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
  { name: "NEXT_PUBLIC_log_SUPABASE_ANON_KEY", value: process.env.NEXT_PUBLIC_log_SUPABASE_ANON_KEY },
  { name: "log_SUPABASE_ANON_KEY", value: process.env.log_SUPABASE_ANON_KEY },
  { name: "SUPABASE_ANON_KEY", value: process.env.SUPABASE_ANON_KEY },
  // The newer sb_publishable_ format is an equally valid public key.
  { name: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", value: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
  { name: "log_SUPABASE_PUBLISHABLE_KEY", value: process.env.log_SUPABASE_PUBLISHABLE_KEY },
];

function firstSet(candidates: Candidate[]): Candidate | null {
  for (const candidate of candidates) {
    if (candidate.value !== undefined && candidate.value.trim().length > 0) {
      return { name: candidate.name, value: candidate.value.trim() };
    }
  }
  return null;
}

const resolvedUrl = firstSet(URL_CANDIDATES);
const resolvedKey = firstSet(KEY_CANDIDATES);

export const SUPABASE_URL = resolvedUrl?.value ?? "";
export const SUPABASE_ANON_KEY = resolvedKey?.value ?? "";

/** Which variable each value came from — shown on the setup screen. */
export const SUPABASE_URL_SOURCE = resolvedUrl?.name ?? null;
export const SUPABASE_KEY_SOURCE = resolvedKey?.name ?? null;

export const isSupabaseConfigured =
  SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

export function requireSupabaseEnv() {
  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.",
    );
  }
  return { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY };
}

export type EnvStatus = "missing" | "malformed" | "ok";

export type EnvCheck = {
  label: string;
  status: EnvStatus;
  /** The variable the value was read from, once one is found. */
  source: string | null;
  /** Safe to display: never the whole key. */
  detail: string;
  /** Names searched, so an unknown prefix is obvious. */
  searched: string[];
};

function checkUrl(): EnvCheck {
  const searched = URL_CANDIDATES.map((c) => c.name);
  const label = "Supabase URL";

  if (!resolvedUrl) {
    return { label, status: "missing", source: null, detail: "none of these are set", searched };
  }

  try {
    const url = new URL(resolvedUrl.value!);
    if (url.protocol !== "https:") {
      return {
        label,
        status: "malformed",
        source: resolvedUrl.name,
        detail: `must start with https:// — got ${url.protocol}//`,
        searched,
      };
    }
    return { label, status: "ok", source: resolvedUrl.name, detail: url.host, searched };
  } catch {
    return {
      label,
      status: "malformed",
      source: resolvedUrl.name,
      detail: "not a valid URL",
      searched,
    };
  }
}

function checkKey(): EnvCheck {
  const searched = KEY_CANDIDATES.map((c) => c.name);
  const label = "Supabase public key";

  if (!resolvedKey) {
    return { label, status: "missing", source: null, detail: "none of these are set", searched };
  }

  const value = resolvedKey.value!;
  // A public key is either a JWT (three dot-separated parts) or the newer
  // sb_publishable_ format. Anything else is reported but not treated as
  // fatal, so an unfamiliar future format cannot lock a working deployment
  // out of its own database.
  const looksRight = value.split(".").length === 3 || value.startsWith("sb_publishable_");

  if (!looksRight) {
    return {
      label,
      status: "malformed",
      source: resolvedKey.name,
      detail: `${value.length} characters, but not a JWT or sb_publishable_ key`,
      searched,
    };
  }

  return {
    label,
    status: "ok",
    source: resolvedKey.name,
    detail: `${value.length} characters, starts ${value.slice(0, 6)}…`,
    searched,
  };
}

/**
 * What this particular build actually received. Rendered on the setup
 * screen so a misconfigured deployment can be diagnosed from the deployment
 * itself, without digging through a hosting dashboard.
 */
export function describeEnv(): {
  checks: EnvCheck[];
  commit: string | null;
  builtFor: string | null;
} {
  return {
    checks: [checkUrl(), checkKey()],
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    builtFor: process.env.VERCEL_ENV ?? null,
  };
}

/** Absolute origin of this deployment, used for auth email redirects. */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.trim().replace(/\/$/, "");
  const vercel = process.env.NEXT_PUBLIC_VERCEL_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel.trim().replace(/\/$/, "")}`;
  return "http://localhost:3000";
}
