import Link from "next/link";
import type { Metadata } from "next";
import { SettingsForm } from "@/components/SettingsForm";
import { ConfirmSubmit } from "@/components/forms";
import { PageHeader } from "@/components/ui";
import { TrashIcon } from "@/components/icons";
import { sweepNow } from "@/app/actions/settings";
import {
  getArchiveCandidates,
  getArchivedCustomers,
  getSettings,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/supabase/server";
import { formatDate } from "@/lib/dates";
import { plural } from "@/lib/format";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  const [settings, archived] = await Promise.all([
    getSettings(),
    getArchivedCustomers(),
  ]);

  const candidates = user ? await getArchiveCandidates(user.id) : [];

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
                    href={`/customers/${candidate.id}`}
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

            <form action={sweepNow} className="mt-4 flex justify-end">
              <ConfirmSubmit
                className="btn"
                pendingLabel="Tidying…"
                message={`Move ${candidates.length} customer(s) to the Trash now? Their jobs and totals are not affected, and you can restore them.`}
              >
                Tidy up now
              </ConfirmSubmit>
            </form>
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
    </div>
  );
}
