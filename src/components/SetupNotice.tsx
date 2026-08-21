import { WarningIcon, CheckIcon } from "@/components/icons";
import { describeEnv, type EnvCheck } from "@/lib/env";

const STEPS = [
  {
    title: "Name the variables something the app looks for",
    body: "Any one of the names listed above will do. If your Supabase↔Vercel integration used a prefix the app does not know, the quickest fix is to add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY alongside what you have.",
  },
  {
    title: "Tick the Production environment",
    body: "A variable set only for Preview or Development will not reach the production deployment.",
  },
  {
    title: "Redeploy",
    body: "This is the step people miss. These values are baked into the build, so a deployment made before you added them will never see them. Deployments → ⋯ → Redeploy.",
  },
  {
    title: "Run the SQL",
    body: "Supabase → SQL Editor. Run supabase/schema.sql, then supabase/provision-user.sql to create your login.",
  },
];

const TONE: Record<
  EnvCheck["status"],
  { color: string; soft: string; label: string }
> = {
  ok: { color: "var(--ok)", soft: "var(--ok-soft)", label: "Found" },
  missing: { color: "var(--danger)", soft: "var(--danger-soft)", label: "Missing" },
  malformed: { color: "var(--warn)", soft: "var(--warn-soft)", label: "Wrong value" },
};

/** Shown instead of the app when Supabase credentials are missing. */
export function SetupNotice() {
  const { checks, commit, builtFor } = describeEnv();
  const allFound = checks.every((check) => check.status === "ok");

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
          Work Log Tracker is deployed and running — it just cannot find its
          Supabase credentials. Here is exactly what this build received.
        </p>

        {/* The diagnosis: what the running build actually has. */}
        <ul className="mt-6 space-y-3">
          {checks.map((check) => {
            const tone = TONE[check.status];
            return (
              <li
                key={check.label}
                className="rounded-lg px-3.5 py-3"
                style={{ backgroundColor: `rgb(${tone.soft})` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-sm font-semibold">{check.label}</span>
                  <span
                    className="chip"
                    style={{
                      backgroundColor: "rgb(var(--surface))",
                      color: `rgb(${tone.color})`,
                    }}
                  >
                    {check.status === "ok" && <CheckIcon className="h-3 w-3" />}
                    {tone.label}
                  </span>
                </div>

                {check.source ? (
                  <p className="muted mt-1 text-xs">
                    read from <code className="text-[11px]">{check.source}</code> —{" "}
                    {check.detail}
                  </p>
                ) : (
                  <div className="mt-1.5">
                    <p className="muted text-xs">
                      Searched these names, none were set:
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                      {check.searched.map((name) => (
                        <li key={name}>
                          <code
                            className="rounded px-1.5 py-0.5 text-[11px]"
                            style={{ backgroundColor: "rgb(var(--surface))" }}
                          >
                            {name}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {allFound && (
          <p
            className="mt-3 rounded-lg px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: "rgb(var(--warn-soft))",
              color: "rgb(var(--warn))",
            }}
          >
            Both values were found, yet this screen is still showing. That can
            only mean an older build is being served — redeploy.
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
