import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SUPABASE_URL } from "@/lib/env";

export type SetupStatus =
  | { state: "ready" }
  | { state: "schema-missing"; detail: string }
  | { state: "unreachable"; detail: string };

/**
 * Asks the database whether the app's tables exist.
 *
 * "Invalid login credentials" is the same answer whether the account is
 * missing or the password is wrong, and it looks identical to a database
 * that was never set up at all. This separates those cases so the login
 * page can say which one it is.
 *
 * The query runs as the anonymous role. When the schema is present,
 * row-level security filters every row away and the result is simply
 * empty — an empty result is a healthy result here. When the schema is
 * absent, PostgREST says so, and that is the signal we want.
 */
export async function getSetupStatus(): Promise<SetupStatus> {
  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from("jobs").select("id").limit(1);

    if (!error) return { state: "ready" };

    // 42P01 is Postgres' "undefined table"; PGRST205 is PostgREST failing to
    // find it in its schema cache. Either means schema.sql has not run.
    const missing =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /does not exist|could not find the table|schema cache/i.test(error.message);

    if (missing) {
      return { state: "schema-missing", detail: error.message };
    }

    // Anything else (a bad key, a paused project, a network failure) is a
    // connection problem rather than a missing schema.
    return { state: "unreachable", detail: error.message };
  } catch (error) {
    return {
      state: "unreachable",
      detail: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * The project reference from the Supabase URL, e.g. `abcdefgh` from
 * `https://abcdefgh.supabase.co`. Shown so it is obvious whether the SQL
 * was run against the same project the app is pointed at — running it in
 * the wrong project looks exactly like not running it at all.
 */
export function supabaseProjectRef(): string | null {
  try {
    const host = new URL(SUPABASE_URL).host;
    const ref = host.split(".")[0];
    return ref && ref !== "localhost" && ref !== "127" ? ref : host;
  } catch {
    return null;
  }
}
