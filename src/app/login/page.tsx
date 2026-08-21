import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { SetupNotice } from "@/components/SetupNotice";
import { SetupBanner } from "@/components/SetupBanner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ClockIcon, MoneyIcon, ChartIcon } from "@/components/icons";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { getSetupStatus, supabaseProjectRef } from "@/lib/setup-status";
import { delay } from "@/lib/motion";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const HIGHLIGHTS = [
  {
    Icon: ClockIcon,
    title: "Log it from the truck",
    body: "Date, customer, hours, what you charged. Hours take 7.5, 7:30 or 7h 30m.",
  },
  {
    Icon: MoneyIcon,
    title: "Never lose track of a debt",
    body: "Unpaid jobs stay pinned to the top and aged into 30/60/90 day buckets.",
  },
  {
    Icon: ChartIcon,
    title: "Weekly, monthly, yearly",
    body: "Hours, billed, collected and your blended hourly rate, worked out for you.",
  },
];

export default async function LoginPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  // Ask the database whether it is actually set up, so a failed sign-in
  // can be explained rather than just reported.
  const status = await getSetupStatus();

  return (
    <main className="relative min-h-screen overflow-hidden">
      {/* Slow-drifting colour wash. Transform-only, so it costs nothing. */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div
          className="anim-drift absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full opacity-40 blur-3xl"
          style={{ backgroundColor: "rgb(var(--primary) / 0.35)" }}
        />
        <div
          className="anim-drift absolute -bottom-52 -right-32 h-[34rem] w-[34rem] rounded-full opacity-30 blur-3xl"
          style={{
            backgroundColor: "rgb(var(--ok) / 0.35)",
            animationDelay: "-7s",
          }}
        />
        <div
          className="anim-drift absolute left-1/2 top-1/3 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{
            backgroundColor: "rgb(var(--danger) / 0.3)",
            animationDelay: "-13s",
          }}
        />
      </div>

      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-12 px-5 py-12 lg:flex-row lg:items-center lg:gap-20">
        {/* Brand side */}
        <section className="flex-1 lg:max-w-lg">
          <div className="anim-fade-up flex items-center gap-3">
            <span
              className="relative flex h-11 w-11 items-center justify-center rounded-xl text-lg font-black"
              style={{
                backgroundColor: "rgb(var(--primary))",
                color: "rgb(var(--primary-fg))",
              }}
            >
              WL
              <span
                className="anim-pulse-ring absolute inset-0 rounded-xl"
                style={{ backgroundColor: "rgb(var(--primary) / 0.5)" }}
                aria-hidden
              />
            </span>
            <div>
              <h1 className="text-2xl font-black tracking-tight">Work Log</h1>
              <p className="muted text-xs">Hours, jobs & who owes you</p>
            </div>
          </div>

          <h2
            className="anim-fade-up mt-8 text-3xl font-black leading-tight tracking-tight sm:text-4xl"
            style={delay(80)}
          >
            Know exactly who
            <br />
            <span style={{ color: "rgb(var(--danger))" }}>still owes you</span>.
          </h2>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ Icon, title, body }, index) => (
              <li
                key={title}
                className="anim-fade-up stagger flex gap-3"
                style={{ "--i": index + 3 } as React.CSSProperties}
              >
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: "rgb(var(--primary-soft))",
                    color: "rgb(var(--primary))",
                  }}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="muted text-sm">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Sign-in card */}
        <section className="w-full lg:max-w-md">
          <div className="anim-scale-in card p-6 sm:p-7" style={delay(60)}>
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Sign in</h2>
                <p className="muted mt-1 text-sm">
                  Your log is private to your account.
                </p>
              </div>
              <ThemeToggle />
            </div>

            <SetupBanner status={status} projectRef={supabaseProjectRef()} />

            <Suspense
              fallback={
                <div className="space-y-4">
                  <div className="skeleton h-16" />
                  <div className="skeleton h-16" />
                  <div className="skeleton h-10" />
                </div>
              }
            >
              <LoginForm
                supabaseUrl={SUPABASE_URL}
                supabaseAnonKey={SUPABASE_ANON_KEY}
              />
            </Suspense>
          </div>

          <p className="anim-fade-in muted mt-5 text-center text-xs" style={delay(420)}>
            Protected by row-level security in Postgres — not just by this form.
          </p>
        </section>
      </div>
    </main>
  );
}
