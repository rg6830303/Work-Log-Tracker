import Link from "next/link";
import { redirect } from "next/navigation";
import { SideNav, TabBar } from "@/components/Nav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SetupNotice } from "@/components/SetupNotice";
import { PlusIcon } from "@/components/icons";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/supabase/server";
import { getUnpaidJobs } from "@/lib/queries";
import { money } from "@/lib/format";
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

  const unpaid = await getUnpaidJobs();
  const owed = summarize(unpaid);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className="surface sticky top-0 hidden h-screen w-64 shrink-0 border-r p-4 lg:flex lg:flex-col"
      >
        <Link href="/" className="mb-6 block px-2">
          <p className="text-lg font-bold tracking-tight">Work Log</p>
          <p className="muted text-xs">Hours, jobs & who owes you</p>
        </Link>

        <SideNav owedCount={owed.unpaidCount} />

        <Link href="/jobs/new" className="btn btn-primary mt-4">
          <PlusIcon className="h-4 w-4" /> Log a job
        </Link>

        <div className="mt-auto space-y-3 pt-6">
          {owed.outstanding > 0 && (
            <div
              className="rounded-lg p-3"
              style={{ backgroundColor: "rgb(var(--danger-soft))" }}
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
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="muted truncate text-xs" title={user.email ?? ""}>
              {user.email}
            </p>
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
          <Link href="/" className="font-bold tracking-tight">
            Work Log
          </Link>
          <div className="flex items-center gap-2">
            {owed.outstanding > 0 && (
              <Link href="/owed" className="chip chip-unpaid nums">
                {money(owed.outstanding)} owed
              </Link>
            )}
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile floating action + tab bar */}
      <Link
        href="/jobs/new"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full shadow-lg lg:hidden"
        style={{
          backgroundColor: "rgb(var(--primary))",
          color: "rgb(var(--primary-fg))",
        }}
        aria-label="Log a job"
      >
        <PlusIcon className="h-6 w-6" />
      </Link>
      <TabBar owedCount={owed.unpaidCount} />
    </div>
  );
}
