import { WarningIcon } from "@/components/icons";

const STEPS = [
  {
    title: "Create a Supabase project",
    body: "supabase.com → New project. Note the project URL and the anon public key from Project Settings → API.",
  },
  {
    title: "Run the schema",
    body: "Open the SQL Editor in Supabase, paste the contents of supabase/schema.sql from this repo, and run it. It creates the customers and jobs tables with row-level security.",
  },
  {
    title: "Set the environment variables",
    body: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel (Project → Settings → Environment Variables), or in a local .env.local file, then redeploy.",
  },
];

/** Shown instead of the app when Supabase credentials are missing. */
export function SetupNotice() {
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
          Work Log Tracker is running, but it has no Supabase project to talk
          to yet. Three steps and it is live.
        </p>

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

        <pre
          className="mt-6 overflow-x-auto rounded-lg p-4 text-xs"
          style={{ backgroundColor: "rgb(var(--surface-2))" }}
        >
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key`}
        </pre>

        <p className="muted mt-4 text-xs">
          Full walkthrough, including the Vercel deploy, is in README.md.
        </p>
      </div>
    </main>
  );
}
