"use client";

import { useData } from "@/lib/use-data";
import Link from "next/link";
import { JobsTable } from "@/components/JobsTable";
import { ConfirmSubmit } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { settleCustomer } from "@/lib/mutations";
import { getUnpaidJobs } from "@/lib/queries";
import { ageLabel, todayISO } from "@/lib/dates";
import { hoursNumber, money, plural } from "@/lib/format";
import { agingBuckets, customerBalances, summarize } from "@/lib/stats";


export default function OwedPage() {
  const LOADED = useData(async () => {
    const unpaid = await getUnpaidJobs();
    return { unpaid };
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

  const { unpaid } = LOADED.data;
  const totals = summarize(unpaid);
  const debtors = customerBalances(unpaid);
  const aging = agingBuckets(unpaid);
  const today = todayISO();

  if (!unpaid.length) {
    return (
      <>
        <PageHeader title="Money owed" subtitle="Every job that has not been paid for." />
        <EmptyState
          title="You are all square"
          body="Nobody owes you anything right now. Unpaid jobs land here the moment you log one."
          action={
            <Link href="/jobs/new" className="btn btn-primary">
              Log a job
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Money owed"
        subtitle={`${money(totals.outstanding)} across ${plural(
          totals.unpaidCount,
          "job",
        )} and ${plural(debtors.length, "customer")}`}
      />

      {/* How stale the debt is. Anything in the last column needs a phone call. */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Under 30 days" amount={aging.current} format="money" />
        <StatCard
          index={1}
          label="30 – 59 days"
          amount={aging.days30}
          format="money"
          tone="primary"
        />
        <StatCard
          index={2}
          label="60 – 89 days"
          amount={aging.days60}
          format="money"
          tone={aging.days60 > 0 ? "danger" : "default"}
        />
        <StatCard
          index={3}
          label="90+ days"
          amount={aging.days90plus}
          format="money"
          hint={aging.days90plus > 0 ? "Time to make some calls" : undefined}
          tone={aging.days90plus > 0 ? "danger" : "default"}
        />
      </div>

      <div className="space-y-6">
        {debtors.map((debtor) => (
          <section key={debtor.customerId} className="card overflow-hidden">
            <header
              className="flex flex-wrap items-start justify-between gap-4 border-b p-5"
              style={{ borderColor: "rgb(var(--border))" }}
            >
              <div className="min-w-0">
                <Link
                  href={`/customers/view/?id=${debtor.customerId}`}
                  className="text-lg font-bold tracking-tight hover:underline"
                >
                  {debtor.name}
                </Link>
                <p className="muted mt-0.5 text-sm">
                  {plural(debtor.totals.unpaidCount, "unpaid job")} ·{" "}
                  {hoursNumber(debtor.totals.unpaidHours)} hours
                  {debtor.oldestUnpaidDate && (
                    <> · oldest {ageLabel(debtor.oldestUnpaidDate, today)} old</>
                  )}
                </p>
                {(debtor.phone || debtor.email) && (
                  <p className="mt-1.5 flex flex-wrap gap-3 text-sm">
                    {debtor.phone && (
                      <a href={`tel:${debtor.phone}`} className="link">
                        {debtor.phone}
                      </a>
                    )}
                    {debtor.email && (
                      <a href={`mailto:${debtor.email}`} className="link">
                        {debtor.email}
                      </a>
                    )}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="label">Owes you</p>
                  <p
                    className="nums text-2xl font-bold"
                    style={{ color: "rgb(var(--danger))" }}
                  >
                    {money(debtor.totals.outstanding)}
                  </p>
                </div>
                <ActionForm action={settleCustomer}>
                  <input
                    type="hidden"
                    name="customer_id"
                    value={debtor.customerId}
                  />
                  <ConfirmSubmit
                    className="btn btn-primary"
                    pendingLabel="Settling…"
                    message={`Mark all ${debtor.totals.unpaidCount} unpaid job(s) for ${debtor.name} as paid, totalling ${money(
                      debtor.totals.outstanding,
                    )}?`}
                  >
                    Settle up
                  </ConfirmSubmit>
                </ActionForm>
              </div>
            </header>

            <div className="p-4">
              <JobsTable jobs={debtor.jobs} showCustomer={false} />
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
