"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Most failures here are one of two things: the schema has not been run
 * yet, or the Supabase keys point somewhere unexpected. Say so plainly
 * instead of showing a stack trace.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const looksLikeMissingSchema =
    /relation .* does not exist|schema cache|does not exist/i.test(error.message);

  return (
    <div className="card mx-auto max-w-xl p-6">
      <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>

      {looksLikeMissingSchema ? (
        <p className="muted mt-2 text-sm">
          The database is reachable but the tables are missing. Open the
          Supabase SQL Editor, paste in <code>supabase/schema.sql</code> from
          this repo, and run it.
        </p>
      ) : (
        <p className="muted mt-2 text-sm">
          The app could not load that page. Check that your Supabase URL and
          anon key are set correctly, then try again.
        </p>
      )}

      <pre
        className="mt-4 overflow-x-auto rounded-lg p-3 text-xs"
        style={{ backgroundColor: "rgb(var(--surface-2))" }}
      >
        {error.message}
      </pre>

      <div className="mt-5 flex gap-2">
        <button type="button" onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <Link href="/" className="btn">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
