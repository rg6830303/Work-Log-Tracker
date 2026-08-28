"use client";

import { useSearchParams } from "next/navigation";
import { useData } from "@/lib/use-data";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerForm } from "@/components/CustomerForm";
import { JobsTable } from "@/components/JobsTable";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { PinIcon, PlusIcon, RestoreIcon } from "@/components/icons";
import { settleCustomer } from "@/lib/mutations";
import {
  archiveCustomer,
  restoreCustomer,
  toggleCustomerPin,
} from "@/lib/mutations";
import { getCustomer, getCustomerJobs } from "@/lib/queries";
import { ageLabel, formatDate, todayISO } from "@/lib/dates";
import { hoursNumber, money, plural } from "@/lib/format";
import { summarize, unpaidOldestFirst } from "@/lib/stats";


export default function CustomerPage() {
  const searchParams = useSearchParams();
  const rowId = searchParams.get("id") ?? "";
  const LOADED = useData(async () => {
    const [customer, jobs] = await Promise.all([
    getCustomer(rowId),
    getCustomerJobs(rowId),
    ]);
    return { customer, jobs };
  }, []);

  if (!LOADED.data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  const { customer, jobs } = LOADED.data;
  if (!customer) notFound();

  const totals = summarize(jobs);
  const unpaid = unpaidOldestFirst(jobs);
  const today = todayISO();

  return (
    <>
      <PageHeader
        title={customer.name}
        subtitle={
          totals.jobCount
            ? `${plural(totals.jobCount, "job")} · first logged ${formatDate(
                jobs[jobs.length - 1]?.job_date,
              )}`
            : "No jobs logged yet"
        }
        actions={
          <>
            <ActionForm action={toggleCustomerPin}>
              <input type="hidden" name="id" value={customer.id} />
              <input
                type="hidden"
                name="pinned"
                value={customer.pinned ? "false" : "true"}
              />
              <SubmitButton
                className={`btn ${customer.pinned ? "btn-primary" : ""}`}
                pendingLabel="…"
                title={
                  customer.pinned
                    ? "Unpin — auto-delete may archive them once they go quiet"
                    : "Pin — never archived by auto-delete"
                }
              >
                <PinIcon className="h-4 w-4" />
                {customer.pinned ? "Pinned" : "Pin"}
              </SubmitButton>
            </ActionForm>

            {customer.deleted_at ? (
              <ActionForm action={restoreCustomer}>
                <input type="hidden" name="id" value={customer.id} />
                <SubmitButton className="btn" pendingLabel="…">
                  <RestoreIcon className="h-4 w-4" /> Restore
                </SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm action={archiveCustomer}>
                <input type="hidden" name="id" value={customer.id} />
                <input type="hidden" name="redirect" value="customers" />
                <ConfirmSubmit
                  className="btn"
                  pendingLabel="Archiving…"
                  message={`Move ${customer.name} to the Trash? Their ${jobs.length} job(s) stay in the log and keep counting towards your totals — this only takes them off the customer list, and you can restore them.`}
                >
                  Archive
                </ConfirmSubmit>
              </ActionForm>
            )}

            <Link
              href={`/jobs/new?customer=${customer.id}`}
              className="btn btn-primary"
            >
              <PlusIcon className="h-4 w-4" /> Log a job
            </Link>
          </>
        }
      />

      {customer.deleted_at && (
        <p
          className="mb-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--warn-soft))",
            color: "rgb(var(--warn))",
          }}
        >
          This customer is in the Trash. Their jobs below are still in your log
          and still count towards every total — restore them to put them back
          on the customer list.
        </p>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard index={0} label="Hours" amount={totals.hours} format="hours" />
        <StatCard
          index={1}
          label="Billed"
          amount={totals.billed}
          format="money"
          tone="primary"
        />
        <StatCard
          index={2}
          label="Collected"
          amount={totals.collected}
          format="money"
          tone="ok"
        />
        <StatCard
          index={3}
          label="Owes you"
          amount={totals.outstanding}
          format="money"
          hint={
            totals.unpaidCount
              ? `${plural(totals.unpaidCount, "unpaid job")}`
              : "All settled"
          }
          tone={totals.outstanding > 0 ? "danger" : "default"}
        />
        <StatCard
          index={4}
          label="Avg rate"
          value={totals.avgRate === null ? "—" : undefined}
          amount={totals.avgRate ?? undefined}
          format={totals.avgRate === null ? undefined : "money"}
          hint={`${hoursNumber(totals.avgHoursPerJob)} hrs / job`}
        />
      </div>

      {(customer.phone || customer.email || customer.notes) && (
        <div className="card mb-6 flex flex-wrap items-start gap-x-8 gap-y-3 p-4 text-sm">
          {customer.phone && (
            <div>
              <p className="label">Phone</p>
              <a href={`tel:${customer.phone}`} className="link">
                {customer.phone}
              </a>
            </div>
          )}
          {customer.email && (
            <div>
              <p className="label">Email</p>
              <a href={`mailto:${customer.email}`} className="link">
                {customer.email}
              </a>
            </div>
          )}
          {customer.notes && (
            <div className="min-w-[200px] flex-1">
              <p className="label">Notes</p>
              <p className="whitespace-pre-line">{customer.notes}</p>
            </div>
          )}
        </div>
      )}

      {unpaid.length > 0 && (
        <section className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Outstanding — {money(totals.outstanding)}
              <span className="muted ml-2 text-sm font-normal">
                oldest {ageLabel(unpaid[0].job_date, today)} old
              </span>
            </h2>
            <ActionForm action={settleCustomer}>
              <input type="hidden" name="customer_id" value={customer.id} />
              <ConfirmSubmit
                className="btn btn-primary"
                pendingLabel="Settling…"
                message={`Mark all ${unpaid.length} unpaid job(s) for ${customer.name} as paid, totalling ${money(
                  totals.outstanding,
                )}?`}
              >
                Settle up
              </ConfirmSubmit>
            </ActionForm>
          </div>
          <JobsTable jobs={unpaid} showCustomer={false} />
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold tracking-tight">
          Job history
        </h2>
        {jobs.length ? (
          <JobsTable jobs={jobs} showCustomer={false} />
        ) : (
          <EmptyState
            title="Nothing logged yet"
            body={`Log the first job for ${customer.name} and it will show up here.`}
            action={
              <Link
                href={`/jobs/new?customer=${customer.id}`}
                className="btn btn-primary"
              >
                Log a job
              </Link>
            }
          />
        )}
      </section>

      <section className="mx-auto max-w-2xl">
        <h2 className="mb-3 text-lg font-semibold tracking-tight">
          Customer details
        </h2>
        <CustomerForm customer={customer} jobCount={jobs.length} />
      </section>
    </>
  );
}
