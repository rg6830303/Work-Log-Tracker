import Link from "next/link";
import type { Metadata } from "next";
import { CopySql } from "@/components/CopySql";
import { SetupNotice } from "@/components/SetupNotice";
import { CheckIcon, WarningIcon } from "@/components/icons";
import { isSupabaseConfigured } from "@/lib/env";
import { getSetupStatus, supabaseProjectRef } from "@/lib/setup-status";
import { SCHEMA_SQL, SETUP_SQL } from "@/lib/setup-sql";

export const metadata: Metadata = { title: "Set up the database" };
export const dynamic = "force-dynamic";

/**
 * Hands over the SQL this deployment needs, with a copy button.
 *
 * The SQL contains the initial password, so it is only served while the
 * database has no tables — the one window where it is needed and where
 * there is no data to protect yet. Once the schema exists this page stops
 * showing it.
 */
export default async function SetupPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  const status = await getSetupStatus();
  const projectRef = supabaseProjectRef();

  if (status.state === "ready") {
    return (
      <main className="mx-auto max-w-3xl px-5 py-12">
        <div className="card p-7">
          <div
            className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
            style={{
              backgroundColor: "rgb(var(--ok-soft))",
              color: "rgb(var(--ok))",
            }}
          >
            <CheckIcon />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            The database is already set up
          </h1>
          <p className="muted mt-2 text-sm">
            The tables exist on project{" "}
            <code className="text-xs">{projectRef}</code>, so there is nothing
            you have to run. This page hides the first-time setup SQL once that
            is true, because it contains the initial password.
          </p>
          <Link href="/login" className="btn btn-primary mt-6">
            Go to sign in
          </Link>
          <p className="muted mt-4 text-xs">
            Need to reset the password? Edit{" "}
            <code className="text-[11px]">v_password</code> in{" "}
            <code className="text-[11px]">supabase/provision-user.sql</code> and
            run that file again — re-running resets it.
          </p>
        </div>

        {/* The upgrade path. A deployment whose tables were created by an
            older version of this app is missing whatever the schema has
            gained since — the account-management functions, most recently.
            Unlike the full setup, the schema on its own carries no
            password, so it can be handed over at any time. */}
        <div className="card mt-6 p-7">
          <h2 className="text-lg font-semibold tracking-tight">
            Updating an existing database
          </h2>
          <p className="muted mt-2 text-sm">
            If the app has been updated but this database has not — a screen
            missing that the app says should be there, or Settings telling you
            an update is needed — this is the fix. It is the current schema,
            and nothing else.
          </p>
          <p className="muted mt-2 text-sm">
            Every statement is written to be re-runnable, so it adds what is
            missing and leaves everything else exactly as it is. Your jobs,
            customers, expenses and photos are not touched, and neither are
            any passwords.
          </p>

          <div className="mt-5">
            <CopySql sql={SCHEMA_SQL} />
          </div>

          <p className="muted mt-4 text-sm">
            Paste it into <strong>SQL Editor → New query</strong> on project{" "}
            <code className="text-xs">{projectRef}</code> and hit Run.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <div
        className="mb-6 flex h-11 w-11 items-center justify-center rounded-xl"
        style={{
          backgroundColor: "rgb(var(--warn-soft))",
          color: "rgb(var(--warn))",
        }}
      >
        <WarningIcon />
      </div>

      <h1 className="text-3xl font-bold tracking-tight">Set up the database</h1>
      <p className="muted mt-2">
        Two minutes, one copy-paste. Nothing works until this is done —
        there are no tables and no account to sign in to yet.
      </p>

      <ol className="mt-8 space-y-6">
        <li className="flex gap-3">
          <Step n={1} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Copy the SQL</p>
            <p className="muted mb-3 mt-0.5 text-sm">
              This is exactly what your deployment needs — the tables, the
              security rules and the login account.
            </p>
            <CopySql sql={SETUP_SQL} />
          </div>
        </li>

        <li className="flex gap-3">
          <Step n={2} />
          <div>
            <p className="font-semibold">Open the Supabase SQL Editor</p>
            <p className="muted mt-0.5 text-sm">
              supabase.com → your project
              {projectRef && (
                <>
                  {" "}
                  <code className="text-xs">{projectRef}</code>
                </>
              )}{" "}
              → <strong>SQL Editor</strong> → <strong>New query</strong>.
            </p>
            <p className="muted mt-1 text-xs">
              It must be that project. Running this in a different one looks
              exactly like not running it at all.
            </p>
          </div>
        </li>

        <li className="flex gap-3">
          <Step n={3} />
          <div>
            <p className="font-semibold">Paste and Run</p>
            <p className="muted mt-0.5 text-sm">
              Paste, then hit <strong>Run</strong>. It should finish in a second
              or two. Safe to run more than once.
            </p>
          </div>
        </li>

        <li className="flex gap-3">
          <Step n={4} />
          <div>
            <p className="font-semibold">Come back and sign in</p>
            <p className="muted mt-0.5 text-sm">
              Reload the sign-in page. The warning will be gone and your
              username and password will work.
            </p>
            <Link href="/login" className="btn btn-primary mt-3">
              Go to sign in
            </Link>
          </div>
        </li>
      </ol>

      <div
        className="mt-8 rounded-lg border p-4"
        style={{
          backgroundColor: "rgb(var(--surface-2))",
          borderColor: "rgb(var(--border))",
        }}
      >
        <p className="text-sm font-semibold">Change the password afterwards</p>
        <p className="muted mt-1 text-sm">
          The password in this SQL is a starter credential and it is in your
          repository, so treat it as usable rather than secret. Edit{" "}
          <code className="text-xs">v_password</code> in{" "}
          <code className="text-xs">supabase/provision-user.sql</code>, run that
          file again, and it is replaced.
        </p>
      </div>
    </main>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
      style={{
        backgroundColor: "rgb(var(--primary))",
        color: "rgb(var(--primary-fg))",
      }}
    >
      {n}
    </span>
  );
}
