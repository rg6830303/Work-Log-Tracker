"use client";

import Link from "next/link";
import { CopySql } from "@/components/CopySql";
import { SETUP_SQL } from "@/lib/setup-sql";
import { isConfigured, SUPABASE_URL } from "@/lib/supabase/browser";

/**
 * The database setup SQL, with a copy button.
 *
 * The web build could diagnose its own deployment from the server side.
 * This one cannot — there is no server — so it does the one thing that is
 * still useful from a phone: hands over the SQL to paste into the Supabase
 * SQL editor when the schema needs applying or updating.
 */
export default function SetupPage() {
  let projectRef: string | null = null;
  try {
    projectRef = new URL(SUPABASE_URL).host.split(".")[0];
  } catch {
    projectRef = null;
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-5 py-10">
      <h1 className="text-2xl font-bold tracking-tight">Database setup</h1>
      <p className="muted mt-2 text-sm">
        Paste this into your Supabase project under{" "}
        <strong>SQL Editor → New query</strong> and run it. It is safe to run
        more than once and it leaves your jobs, customers and expenses
        exactly where they are.
      </p>

      <div className="card mt-5 p-4 text-sm">
        <p className="label">This app is pointed at</p>
        <p className="nums mt-1 font-semibold">
          {isConfigured ? (projectRef ?? SUPABASE_URL) : "no project — this build has no credentials"}
        </p>
        <p className="muted mt-2 text-xs">
          Run the SQL against this project. Running it against a different
          one looks exactly like not running it at all.
        </p>
      </div>

      <div className="mt-5">
        <CopySql sql={SETUP_SQL} />
      </div>

      <p className="mt-6">
        <Link href="/" className="link">
          ← Back to the log
        </Link>
      </p>
    </main>
  );
}
