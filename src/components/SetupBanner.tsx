import Link from "next/link";
import { WarningIcon } from "@/components/icons";
import type { SetupStatus } from "@/lib/setup-status";

/**
 * Sits above the sign-in form when the database is not ready.
 *
 * Without it, a project whose SQL was never run is indistinguishable from a
 * typo in the password — both produce "that username and password do not
 * match". This says which.
 */
export function SetupBanner({
  status,
  projectRef,
}: {
  status: SetupStatus;
  projectRef: string | null;
}) {
  if (status.state === "ready") return null;

  const schemaMissing = status.state === "schema-missing";

  return (
    <div
      className="anim-fade-up mb-5 rounded-lg border p-4"
      style={{
        backgroundColor: "rgb(var(--warn-soft))",
        borderColor: "rgb(var(--warn) / 0.4)",
      }}
      role="status"
    >
      <p
        className="flex items-center gap-2 text-sm font-bold"
        style={{ color: "rgb(var(--warn))" }}
      >
        <WarningIcon className="h-4 w-4 shrink-0" />
        {schemaMissing
          ? "The database has no tables yet"
          : "Cannot reach the database"}
      </p>

      {schemaMissing ? (
        <>
          <p className="mt-2 text-sm">
            Signing in will fail no matter what you type — there is no account
            to sign in to yet.
          </p>
          <Link href="/setup" className="btn btn-primary mt-3">
            Set up the database →
          </Link>
          <p className="muted mt-2 text-xs">
            Takes two minutes: that page hands you the SQL with a copy button.
          </p>
          {projectRef && (
            <p className="muted mt-2 text-xs">
              Run it against project{" "}
              <code className="text-[11px]">{projectRef}</code> — this app is
              pointed at that one, and running the SQL in a different project
              looks exactly like not running it at all.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-sm">
            The credentials are set, but the database did not answer. Check the
            project is not paused, and that the URL and public key belong to the
            same project.
          </p>
          <p className="muted mt-2 break-words text-xs">{status.detail}</p>
        </>
      )}
    </div>
  );
}
