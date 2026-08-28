"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SideNav, TabBar } from "@/components/Nav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SetupNotice } from "@/components/SetupNotice";
import { PlusIcon, SettingsIcon, ShieldIcon } from "@/components/icons";
import { isConfigured } from "@/lib/supabase/browser";
import { useRequireSession, signOut } from "@/lib/use-session";
import { getUnpaidJobs, isAdmin, sweepIfDue } from "@/lib/queries";
import { money, initials } from "@/lib/format";
import { displayName } from "@/lib/username";
import { summarize, EMPTY_TOTALS, type Totals } from "@/lib/stats";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useRequireSession();
  const pathname = usePathname();

  const [owed, setOwed] = useState<Totals>(EMPTY_TOTALS);
  const [admin, setAdmin] = useState(false);

  // Re-read on every screen change. There is no server to revalidate a
  // cache, so the badge and the Accounts tab refresh by being asked again
  // whenever you move around — which is also exactly when they could have
  // gone stale.
  useEffect(() => {
    if (!user) return;
    let live = true;

    (async () => {
      try {
        // Auto-delete still runs on its own, throttled to once a day, from
        // wherever the app happens to be opened.
        await sweepIfDue();
        const [unpaid, isMaster] = await Promise.all([
          getUnpaidJobs(),
          isAdmin(),
        ]);
        if (!live) return;
        setOwed(summarize(unpaid));
        setAdmin(isMaster);
      } catch {
        // A dropped signal must not blank the shell around the page.
      }
    })();

    return () => {
      live = false;
    };
  }, [user, pathname]);

  if (!isConfigured) return <SetupNotice />;

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-3">
          <div className="skeleton h-8 w-40" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-2/3" />
        </div>
      </div>
    );
  }

  const username = displayName(user) || "Account";

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="surface sticky top-0 hidden h-screen w-64 shrink-0 border-r p-4 lg:flex lg:flex-col">
        <Link href="/" className="anim-fade-in mb-6 flex items-center gap-2.5 px-2">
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
              Hours &amp; money owed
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

          <button type="button" className="btn btn-sm w-full" onClick={signOut}>
            Sign out
          </button>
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
            {admin && (
              <Link href="/accounts" className="btn btn-sm" title="Accounts">
                <ShieldIcon className="h-4 w-4" />
              </Link>
            )}
            <Link href="/settings" className="btn btn-sm" title="Settings">
              <SettingsIcon className="h-4 w-4" />
            </Link>
            <ThemeToggle />
            <button
              type="button"
              className="btn btn-sm"
              title="Sign out"
              onClick={signOut}
            >
              Out
            </button>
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
