import { WarningIcon, CheckIcon } from "@/components/icons";
import { describeEnv, type EnvCheck } from "@/lib/env";

const STEPS = [
  {
    title: "Run the schema",
    body: "Supabase → SQL Editor → New query. Paste supabase/schema.sql from this repo and run it, then supabase/provision-user.sql to create your login.",
  },
  {
    title: "Set the environment variables",
    body: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel → Settings → Environment Variables, with the Production environment ticked.",
  },
  {
    title: "Redeploy",
    body: "This is the step people miss. NEXT_PUBLIC_ variables are baked into the build, so a deployment made before you added them will never see them. Deployments → ⋯ → Redeploy.",
  },
];

const TONE: Record<
  EnvCheck["status"],
  { color: string; soft: string; label: string }
> = {
  ok: { color: "var(--ok)", soft: "var(--ok-soft)", label: "OK" },
  missing: { color: "var(--danger)", soft: "var(--danger-soft)", label: "Missing" },
  blank: { color: "var(--danger)", soft: "var(--danger-soft)", label: "Empty" },
  malformed: { color: "var(--warn)", soft: "var(--warn-soft)", label: "Wrong value" },
};

/** Shown instead of the app when Supabase credentials are missing. */
export function SetupNotice() {
  const { checks, commit, builtFor } = describeEnv();
  const allPresent = checks.every((check) => check.status === "ok");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-5 py-16">
      <div className="card p-7">
        <div
          className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
          style={{
            backgroundColor: "rgb(var(--warn-soft))",
            color: "rgb(var(--warn))",
          }}
        >
          <WarningIcon />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Connect your database
        </h1>
        <p className="muted mt-2 text-sm">
          Work Log Tracker is deployed and running — it just has no Supabase
          project to talk to yet. Here is exactly what this build received.
        </p>

        {/* The diagnosis: what the running build actually has. */}
        <ul className="mt-6 space-y-2">
          {checks.map((check) => {
            const tone = TONE[check.status];
            return (
              <li
                key={check.name}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-3 py-2.5"
                style={{ backgroundColor: `rgb(${tone.soft})` }}
              >
                <code className="text-xs font-semibold">{check.name}</code>
                <span className="flex items-center gap-2">
                  <span className="muted text-xs">{check.detail}</span>
                  <span
                    className="chip"
                    style={{
                      backgroundColor: "rgb(var(--surface))",
                      color: `rgb(${tone.color})`,
                    }}
                  >
                    {check.status === "ok" && (
                      <CheckIcon className="h-3 w-3" />
                    )}
                    {tone.label}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>

        {allPresent && (
          <p
            className="mt-3 rounded-lg px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: "rgb(var(--warn-soft))",
              color: "rgb(var(--warn))",
            }}
          >
            Both variables look right, yet the app still cannot see them. That
            almost always means this page is being served by an older build —
            redeploy.
          </p>
        )}

        <ol className="mt-6 space-y-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={{
                  backgroundColor: "rgb(var(--primary))",
                  color: "rgb(var(--primary-fg))",
                }}
              >
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-semibold">{step.title}</p>
                <p className="muted mt-0.5 text-sm">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="muted mt-6 text-xs">
          Full walkthrough in README.md and docs/tutorial.html.
          {(commit || builtFor) && (
            <>
              {" "}
              This page is served by build{" "}
              <code className="text-[11px]">{commit ?? "unknown"}</code>
              {builtFor ? ` (${builtFor})` : ""} — if that is not your latest
              commit, the deployment is stale.
            </>
          )}
        </p>
      </div>
    </main>
  );
}
