import Link from "next/link";
import { JobsTable } from "@/components/JobsTable";
import { EmptyState, PageHeader, SectionTitle, StatCard } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { getJobsInRange, getUnpaidJobs } from "@/lib/queries";
import {
  endOfPeriod,
  formatDate,
  startOfPeriod,
  todayISO,
} from "@/lib/dates";
import { hoursNumber, money, plural } from "@/lib/format";
import { customerBalances, summarize, unpaidOldestFirst } from "@/lib/stats";
import type { PeriodKey } from "@/lib/types";

export const dynamic = "force-dynamic";

const PERIODS: { key: PeriodKey; label: string; noun: string }[] = [
  { key: "week", label: "This week", noun: "this week" },
  { key: "month", label: "This month", noun: "this month" },
  { key: "year", label: "This year", noun: "this year" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { period?: string };
}) {
  const period: PeriodKey = (["week", "month", "year"] as PeriodKey[]).includes(
    searchParams.period as PeriodKey,
  )
    ? (searchParams.period as PeriodKey)
    : "month";

  const today = todayISO();
  const from = startOfPeriod(today, period);
  const to = endOfPeriod(today, period);

  const [periodJobs, unpaidJobs] = await Promise.all([
    getJobsInRange(from, to),
    getUnpaidJobs(),
  ]);

  const periodTotals = summarize(periodJobs);
  const owed = summarize(unpaidJobs);
  const debtors = customerBalances(unpaidJobs);
  const chasing = unpaidOldestFirst(unpaidJobs).slice(0, 5);
  const recent = periodJobs.slice(0, 5);
  const noun = PERIODS.find((p) => p.key === period)?.noun ?? "this month";

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`${formatDate(from)} – ${formatDate(to)}`}
        actions={
          <Link href="/jobs/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> Log a job
          </Link>
        }
      />

      {/* Money owed is the headline; it sits above everything else. */}
      {owed.outstanding > 0 ? (
        <Link
          href="/owed"
          className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5 transition hover:shadow-md"
          style={{ borderColor: "rgb(var(--danger) / 0.35)" }}
        >
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: "rgb(var(--danger))" }}
            >
              Outstanding
            </p>
            <p
              className="nums mt-1 text-4xl font-bold tracking-tight"
              style={{ color: "rgb(var(--danger))" }}
            >
              {money(owed.outstanding)}
            </p>
            <p className="muted mt-1 text-sm">
              {plural(owed.unpaidCount, "unpaid job")} across{" "}
              {plural(debtors.length, "customer")} ·{" "}
              {hoursNumber(owed.unpaidHours)} hours not yet paid for
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {debtors.slice(0, 3).map((debtor) => (
              <span key={debtor.customerId} className="chip chip-unpaid nums">
                {debtor.name} · {money(debtor.totals.outstanding)}
              </span>
            ))}
            {debtors.length > 3 && (
              <span className="chip chip-neutral">
                +{debtors.length - 3} more
              </span>
            )}
          </div>
        </Link>
      ) : (
        <div
          className="card mb-6 p-5"
          style={{ borderColor: "rgb(var(--ok) / 0.35)" }}
        >
          <p
            className="text-sm font-semibold"
            style={{ color: "rgb(var(--ok))" }}
          >
            Everything is paid up. Nobody owes you a cent.
          </p>
        </div>
      )}

      {/* Period switcher */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PERIODS.map((option) => {
          const active = option.key === period;
          return (
            <Link
              key={option.key}
              href={`/?period=${option.key}`}
              className={`btn btn-sm ${active ? "btn-primary" : ""}`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          index={0}
          label="Hours logged"
          amount={periodTotals.hours}
          format="hours"
          hint={`${plural(periodTotals.jobCount, "job")} ${noun}`}
        />
        <StatCard
          index={1}
          label="Billed"
          amount={periodTotals.billed}
          format="money"
          hint={`${money(periodTotals.collected)} collected`}
          tone="primary"
        />
        <StatCard
          index={2}
          label="Avg hours / job"
          amount={periodTotals.avgHoursPerJob}
          format="hours"
          hint={`${money(periodTotals.avgBilledPerJob)} average job`}
        />
        <StatCard
          index={3}
          label="Avg rate"
          value={periodTotals.avgRate === null ? "—" : undefined}
          amount={periodTotals.avgRate ?? undefined}
          format={periodTotals.avgRate === null ? undefined : "money"}
          hint="Billed ÷ hours"
          tone="ok"
        />
        <StatCard
          index={4}
          label="Unpaid"
          amount={periodTotals.outstanding}
          format="money"
          hint={`${plural(periodTotals.unpaidCount, "job")} ${noun}`}
          tone={periodTotals.outstanding > 0 ? "danger" : "default"}
        />
      </div>

      {chasing.length > 0 && (
        <section className="mt-8">
          <SectionTitle href="/owed" linkLabel="Full list">
            Chase these first
          </SectionTitle>
          <JobsTable jobs={chasing} />
        </section>
      )}

      <section className="mt-8">
        <SectionTitle href="/jobs" linkLabel="All jobs">
          Latest {noun}
        </SectionTitle>
        {recent.length ? (
          <JobsTable jobs={recent} />
        ) : (
          <EmptyState
            title={`No jobs logged ${noun}`}
            body="Log the work as you finish it and the totals above fill themselves in."
            action={
              <Link href="/jobs/new" className="btn btn-primary">
                <PlusIcon className="h-4 w-4" /> Log a job
              </Link>
            }
          />
        )}
      </section>
    </>
  );
}
