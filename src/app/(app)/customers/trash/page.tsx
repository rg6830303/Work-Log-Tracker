import Link from "next/link";
import type { Metadata } from "next";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { EmptyState, PageHeader } from "@/components/ui";
import { RestoreIcon } from "@/components/icons";
import { purgeCustomer, restoreCustomer } from "@/app/actions/customers";
import { getArchivedCustomers, getJobsInRange, getSettings } from "@/lib/queries";
import { daysBetween, formatDate, todayISO } from "@/lib/dates";
import { money, plural } from "@/lib/format";
import { customerBalances } from "@/lib/stats";
import { stagger } from "@/lib/motion";

export const metadata: Metadata = { title: "Trash" };
export const dynamic = "force-dynamic";

export default async function TrashPage({
  searchParams,
}: {
  searchParams: { kept?: string; clash?: string };
}) {
  const [archived, jobs, settings] = await Promise.all([
    getArchivedCustomers(),
    getJobsInRange(),
    getSettings(),
  ]);

  const balancesById = new Map(
    customerBalances(jobs).map((balance) => [balance.customerId, balance]),
  );
  const today = todayISO();

  return (
    <>
      <PageHeader
        title="Trash"
        subtitle="Archived customers. Their jobs are still in the log and still count towards every total."
        actions={
          <Link href="/customers" className="btn">
            Back to customers
          </Link>
        }
      />

      {searchParams.kept === "1" && (
        <p
          className="mb-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--warn-soft))",
            color: "rgb(var(--warn))",
          }}
        >
          That customer was kept. Deleting them for good would also delete
          every job logged against them, including the paid ones you need at
          tax time — so the app will not do it from here. They stay archived,
          which costs you nothing.
        </p>
      )}

      {searchParams.clash === "1" && (
        <p
          className="mb-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--danger-soft))",
            color: "rgb(var(--danger))",
          }}
        >
          Could not restore — you already have an active customer with that
          name. Rename one of them first.
        </p>
      )}

      {archived.length === 0 ? (
        <EmptyState
          title="The Trash is empty"
          body="Customers land here when you archive them, or when auto-delete tidies up someone who has gone quiet. Nothing is ever removed without you asking."
          action={
            <Link href="/settings" className="btn">
              Auto-delete settings
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {archived.map((customer, index) => {
            const balance = balancesById.get(customer.id);
            const jobCount = balance?.totals.jobCount ?? 0;
            const archivedAt = customer.deleted_at?.slice(0, 10) ?? today;
            const age = daysBetween(archivedAt, today);
            const canPurge = jobCount === 0;
            const graceLeft = settings.trash_grace_days - age;

            return (
              <li
                key={customer.id}
                className="card anim-fade-up stagger-fast p-4"
                style={stagger(index)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/customers/${customer.id}`}
                      className="block truncate font-semibold hover:underline"
                    >
                      {customer.name}
                    </Link>
                    <p className="muted text-xs">
                      Archived {formatDate(archivedAt)}
                    </p>
                  </div>
                  {jobCount > 0 && (
                    <span className="chip chip-neutral shrink-0">
                      {plural(jobCount, "job")} kept
                    </span>
                  )}
                </div>

                {balance && balance.totals.billed > 0 && (
                  <p className="muted nums mt-2 text-xs">
                    {money(balance.totals.billed)} billed over their time with
                    you — still counted in your reports.
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <form action={restoreCustomer}>
                    <input type="hidden" name="id" value={customer.id} />
                    <SubmitButton className="btn btn-sm btn-primary" pendingLabel="…">
                      <RestoreIcon className="h-3.5 w-3.5" /> Restore
                    </SubmitButton>
                  </form>

                  {canPurge ? (
                    <form action={purgeCustomer}>
                      <input type="hidden" name="id" value={customer.id} />
                      <ConfirmSubmit
                        className="btn btn-sm btn-danger"
                        pendingLabel="…"
                        message={`Delete ${customer.name} for good? They have no jobs logged, so nothing else is affected.`}
                      >
                        Delete for good
                      </ConfirmSubmit>
                    </form>
                  ) : (
                    <span className="muted text-xs">
                      Kept — has job history
                    </span>
                  )}

                  {canPurge && graceLeft > 0 && (
                    <span className="muted text-xs">
                      {plural(graceLeft, "day")} of grace left
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
