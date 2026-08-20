import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { SetupNotice } from "@/components/SetupNotice";
import { ThemeToggle } from "@/components/ThemeToggle";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (!isSupabaseConfigured) return <SetupNotice />;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Work Log</h1>
          <p className="muted mt-1 text-sm">
            Hours, jobs, and who still owes you money.
          </p>
        </div>
        <ThemeToggle />
      </div>

      <div className="card p-6">
        <Suspense fallback={<p className="muted text-sm">Loading…</p>}>
          <LoginForm />
        </Suspense>
      </div>

      <p className="muted mt-6 text-center text-xs">
        Your logs are private to your account and enforced by row-level
        security in the database.
      </p>
    </main>
  );
}
