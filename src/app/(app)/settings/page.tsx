"use client";

import Link from "next/link";
import { SettingsForm } from "@/components/SettingsForm";
import { ConfirmSubmit } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { ShieldIcon, TrashIcon, WarningIcon } from "@/components/icons";
import { sweepNow } from "@/lib/mutations";
import {
  getAdminStatus,
  getArchiveCandidates,
  getArchivedCustomers,
  getSettings,
} from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { useData } from "@/lib/use-data";
import { formatDate } from "@/lib/dates";
import { plural } from "@/lib/format";

export default function SettingsPage() {
  const { user } = useSession();

  const loaded = useData(async () => {
    const [settings, archived, adminStatus] = await Promise.all([
      getSettings(),
      getArchivedCustomers(),
      getAdminStatus(),
    ]);
    const candidates = user ? await getArchiveCandidates(user.id) : [];
    return { settings, archived, adminStatus, candidates };
  }, [user?.id]);

  if (!loaded.data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="skeleton h-10 w-40" />
        <div className="skeleton h-64 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    );
  }

  const { settings, archived, adminStatus, candidates } = loaded.data;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Settings"
        subtitle="How the app behaves. Everything here is optional."
      />

      <SettingsForm settings={settings} />

      {/* ---------------------------------------------------------------- */}
      <section className="card mt-6 p-5">
        <h2 className="text-lg font-semibold tracking-tight">
          What auto-delete would archive next
        </h2>

        {settings.customer_retention === "never" ? (
          <p className="muted mt-2 text-sm">
            Auto-delete is switched off, so nothing will be archived. Turn it
            on above and this list will show you exactly who it would move
            before anything happens.
          </p>
        ) : candidates.length === 0 ? (
          <p className="muted mt-2 text-sm">
            Nobody qualifies right now. Customers only appear here once they
            have been quiet for the period you chose, owe you nothing, and are
            not pinned.
          </p>
        ) : (
          <>
            <p className="muted mt-2 text-sm">
              These {plural(candidates.length, "customer")} would be moved to
              the Trash. Their jobs stay in the log either way — you can pin
              anyone you want to keep on the list.
            </p>

            <ul className="divide-row mt-4">
              {candidates.map((candidate) => (
                <li
                  key={candidate.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <Link
                    href={`/customers/view/?id=${candidate.id}`}
                    className="font-semibold hover:underline"
                  >
                    {candidate.name}
                  </Link>
                  <span className="muted text-xs">
                    last activity {formatDate(candidate.last_activity.slice(0, 10))}
                    {candidate.job_count > 0
                      ? ` · ${plural(Number(candidate.job_count), "job")} kept`
                      : " · never had a job"}
                  </span>
                </li>
              ))}
            </ul>

            <ActionForm action={sweepNow} className="mt-4 flex justify-end">
              <ConfirmSubmit
                className="btn"
                pendingLabel="Tidying…"
                message={`Move ${candidates.length} customer(s) to the Trash now? Their jobs and totals are not affected, and you can restore them.`}
              >
                Tidy up now
              </ConfirmSubmit>
            </ActionForm>
          </>
        )}
      </section>

      {/* ---------------------------------------------------------------- */}
      <section className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Trash</h2>
          <p className="muted mt-1 text-sm">
            {archived.length === 0
              ? "Nothing archived."
              : `${plural(archived.length, "customer")} archived. Nothing is deleted until you say so.`}
          </p>
        </div>
        <Link href="/customers/trash" className="btn">
          <TrashIcon className="h-4 w-4" /> Open the Trash
        </Link>
      </section>

      {/* The one case worth explaining rather than hiding: this build has
          the console but the database it is pointed at has not had the SQL
          re-run, so the feature is simply absent. Shown to everyone signed
          in, because until the schema is applied there is no way to know
          who the administrator is. */}
      {adminStatus === "not-installed" && (
        <section
          className="mt-6 rounded-lg border p-4"
          style={{
            backgroundColor: "rgb(var(--warn-soft))",
            borderColor: "rgb(var(--warn) / 0.4)",
          }}
        >
          <p
            className="flex items-center gap-2 text-sm font-bold"
            style={{ color: "rgb(var(--warn))" }}
          >
            <WarningIcon className="h-4 w-4 shrink-0" />
            Account management needs a database update
          </p>
          <p className="mt-2 text-sm">
            This deployment can manage sign-in accounts, but the database it
            is pointed at has not been updated for it yet, so the screen is
            not available to anyone.
          </p>
          <p className="muted mt-2 text-sm">
            The fix is to run the current{" "}
            <code className="text-xs">supabase/schema.sql</code> against it.
            That page hands it to you with a copy button. It is safe to
            re-run and leaves your jobs, customers and expenses untouched.
          </p>
          <Link href="/setup" className="btn mt-3">
            Get the SQL →
          </Link>
        </section>
      )}

      {/* Administrator only. Rendered from the database's answer, not from
          a username comparison — and the page it links to checks again. */}
      {adminStatus === "admin" && (
        <section className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Accounts</h2>
            <p className="muted mt-1 text-sm">
              Add a sign-in for someone else, change a username or password,
              or remove an account. Only you can see this.
            </p>
          </div>
          <Link href="/accounts" className="btn">
            <ShieldIcon className="h-4 w-4" /> Manage accounts
          </Link>
        </section>
      )}
    </div>
  );
}
