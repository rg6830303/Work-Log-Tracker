/**
 * Supabase credentials come from the environment. They are read lazily so
 * that `next build` still succeeds on a fresh clone that has not been wired
 * up to a project yet — pages render a setup screen instead of crashing.
 *
 * Values are trimmed: a trailing space or newline picked up while pasting
 * into a hosting dashboard is invisible on screen but produces a URL that
 * never resolves and a key that never validates.
 */
const RAW_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const RAW_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const SUPABASE_URL = (RAW_SUPABASE_URL ?? "").trim();
export const SUPABASE_ANON_KEY = (RAW_SUPABASE_ANON_KEY ?? "").trim();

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

/**
 * Note there is no "whitespace" status: values are trimmed above, so a
 * padded value works and there is nothing to report.
 */
export type EnvStatus = "missing" | "blank" | "malformed" | "ok";

export type EnvCheck = {
  name: string;
  status: EnvStatus;
  /** Safe to display: never the whole key. */
  detail: string;
};

function checkUrl(raw: string | undefined): EnvCheck {
  const name = "NEXT_PUBLIC_SUPABASE_URL";
  if (raw === undefined) {
    return { name, status: "missing", detail: "not set on this build" };
  }
  if (raw.trim().length === 0) {
    return { name, status: "blank", detail: "set, but empty" };
  }

  const trimmed = raw.trim();

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") {
      return {
        name,
        status: "malformed",
        detail: `must start with https:// — got ${url.protocol}//`,
      };
    }
    return { name, status: "ok", detail: url.host };
  } catch {
    return { name, status: "malformed", detail: "not a valid URL" };
  }
}

function checkKey(raw: string | undefined): EnvCheck {
  const name = "NEXT_PUBLIC_SUPABASE_ANON_KEY";
  if (raw === undefined) {
    return { name, status: "missing", detail: "not set on this build" };
  }
  if (raw.trim().length === 0) {
    return { name, status: "blank", detail: "set, but empty" };
  }

  const trimmed = raw.trim();
  // Anon keys are either a JWT (three dot-separated parts) or the newer
  // sb_publishable_ format. Anything else is probably the wrong value —
  // reported, but not treated as fatal, so an unfamiliar future format
  // cannot lock a working deployment out of its own database.
  const looksRight =
    trimmed.split(".").length === 3 || trimmed.startsWith("sb_publishable_");

  if (!looksRight) {
    return {
      name,
      status: "malformed",
      detail: `${trimmed.length} characters, but not a JWT or sb_publishable_ key`,
    };
  }

  return {
    name,
    status: "ok",
    detail: `${trimmed.length} characters, starts ${trimmed.slice(0, 6)}…`,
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
    checks: [checkUrl(RAW_SUPABASE_URL), checkKey(RAW_SUPABASE_ANON_KEY)],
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
