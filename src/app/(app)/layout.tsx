import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SideNav, TabBar } from "@/components/Nav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SetupNotice } from "@/components/SetupNotice";
import { NavigationProgress } from "@/components/NavigationProgress";
import { PlusIcon, SettingsIcon, ShieldIcon } from "@/components/icons";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/supabase/server";
import { getUnpaidJobs, isAdmin, sweepIfDue } from "@/lib/queries";
import { money, initials } from "@/lib/format";
import { displayName } from "@/lib/username";
import { summarize } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured) return <SetupNotice />;

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Auto-delete runs from here rather than a cron job: this layout renders
  // on every page, and sweepIfDue() throttles itself to once a day. That
  // keeps the whole feature inside the user's own session, with no
  // scheduled function and no service-role key anywhere.
  await sweepIfDue();

  const [unpaid, admin] = await Promise.all([getUnpaidJobs(), isAdmin()]);
  const owed = summarize(unpaid);
  const username = displayName(user) || "Account";

  return (
    <div className="flex min-h-screen">
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>

      {/* Sidebar */}
      <aside className="surface sticky top-0 hidden h-screen w-64 shrink-0 border-r p-4 lg:flex lg:flex-col">
        <Link
          href="/"
          className="anim-fade-in mb-6 flex items-center gap-2.5 px-2"
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-black"
            style={{
              backgroundColor: "rgb(var(--primary))",
              color: "rgb(var(--primary-fg))",
            }}
          >
            WL
          </span>
          <span>
            <span className="block text-base font-bold leading-tight tracking-tight">
              Work Log
            </span>
            <span className="muted block whitespace-nowrap text-xs leading-tight">
              Hours & money owed
            </span>
          </span>
        </Link>

        <SideNav owedCount={owed.unpaidCount} isAdmin={admin} />

        <Link
          href="/jobs/new"
          className="btn btn-primary anim-fade-up mt-4"
          style={{ animationDelay: "260ms" }}
        >
          <PlusIcon className="h-4 w-4" /> Log a job
        </Link>

        <div className="mt-auto space-y-3 pt-6">
          {owed.outstanding > 0 && (
            <Link
              href="/owed"
              className="anim-fade-up block rounded-lg p-3 transition-transform hover:scale-[1.02]"
              style={{
                backgroundColor: "rgb(var(--danger-soft))",
                animationDelay: "320ms",
              }}
            >
              <p
                className="text-xs font-semibold uppercase tracking-wide"
                style={{ color: "rgb(var(--danger))" }}
              >
                Owed to you
              </p>
              <p
                className="nums text-xl font-bold"
                style={{ color: "rgb(var(--danger))" }}
              >
                {money(owed.outstanding)}
              </p>
            </Link>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  backgroundColor: "rgb(var(--primary-soft))",
                  color: "rgb(var(--primary))",
                }}
              >
                {initials(username)}
              </span>
              <span className="truncate text-sm font-semibold" title={username}>
                {username}
              </span>
            </span>
            <ThemeToggle />
          </div>

          <form action="/auth/signout" method="post">
            <button type="submit" className="btn btn-sm w-full">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="surface sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-black"
              style={{
                backgroundColor: "rgb(var(--primary))",
                color: "rgb(var(--primary-fg))",
              }}
            >
              WL
            </span>
            <span className="font-bold tracking-tight">Work Log</span>
          </Link>
          <div className="flex items-center gap-2">
            {owed.outstanding > 0 && (
              <Link href="/owed" className="chip chip-unpaid nums">
                {money(owed.outstanding)} owed
              </Link>
            )}
            {/* The phone tab bar holds five, which is all that fits
                legibly, so the admin console reaches the small screen
                through here instead. */}
            {admin && (
              <Link href="/accounts" className="btn btn-sm" title="Accounts">
                <ShieldIcon className="h-4 w-4" />
              </Link>
            )}
            <Link href="/settings" className="btn btn-sm" title="Settings">
              <SettingsIcon className="h-4 w-4" />
            </Link>
            <ThemeToggle />
            <form action="/auth/signout" method="post">
              <button type="submit" className="btn btn-sm" title="Sign out">
                Out
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile floating action + tab bar */}
      <Link
        href="/jobs/new"
        className="anim-scale-in fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full transition-transform active:scale-90 lg:hidden"
        style={{
          backgroundColor: "rgb(var(--primary))",
          color: "rgb(var(--primary-fg))",
          boxShadow: "0 10px 26px -8px rgb(var(--primary) / 0.9)",
        }}
        aria-label="Log a job"
      >
        <PlusIcon className="h-6 w-6" />
      </Link>
      <TabBar owedCount={owed.unpaidCount} />
    </div>
  );
}
