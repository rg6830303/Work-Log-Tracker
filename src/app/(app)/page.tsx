"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { JobsTable } from "@/components/JobsTable";
import { EmptyState, PageHeader, SectionTitle, StatCard } from "@/components/ui";
import { ChartIcon, PlusIcon, ReceiptIcon, TruckIcon } from "@/components/icons";
import { getExpensesInRange, getJobsInRange, getUnpaidJobs } from "@/lib/queries";
import {
  endOfPeriod,
  formatDate,
  startOfPeriod,
  todayISO,
} from "@/lib/dates";
import { hoursNumber, money, plural } from "@/lib/format";
import {
  customerBalances,
  profit,
  summarize,
  summarizeExpenses,
  unpaidOldestFirst,
} from "@/lib/stats";
import type { PeriodKey } from "@/lib/types";


const PERIODS: { key: PeriodKey; label: string; noun: string }[] = [
  { key: "week", label: "This week", noun: "this week" },
  { key: "month", label: "This month", noun: "this month" },
  { key: "year", label: "This year", noun: "this year" },
];

export default function DashboardPage() {
  const searchParams = useSearchParams();
  const period: PeriodKey = (["week", "month", "year"] as PeriodKey[]).includes(
    searchParams.get("period") as PeriodKey,
  )
    ? (searchParams.get("period") as PeriodKey)
    : "month";

  const today = todayISO();
  const from = startOfPeriod(today, period);
  const to = endOfPeriod(today, period);

  const LOADED = useData(async () => {
    const [periodJobs, unpaidJobs, periodExpenses] = await Promise.all([
    getJobsInRange(from, to),
    getUnpaidJobs(),
    getExpensesInRange(from, to),
    ]);
    return { periodJobs, unpaidJobs, periodExpenses };
  }, [searchParams.toString()]);

  if (!LOADED.data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  const { periodJobs, unpaidJobs, periodExpenses } = LOADED.data;

  const periodTotals = summarize(periodJobs);
  const periodSpend = summarizeExpenses(periodExpenses);
  const periodProfit = profit(periodTotals, periodSpend);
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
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
          label="Spent"
          amount={periodSpend.spent}
          format="money"
          hint={`${plural(periodSpend.count, "expense")} ${noun}`}
          tone={periodSpend.spent > 0 ? "danger" : "default"}
        />
        <StatCard
          index={5}
          label="Left over"
          amount={periodProfit.net}
          format="money"
          hint="Collected minus what you spent"
          tone={periodProfit.net >= 0 ? "ok" : "danger"}
        />
      </div>

      {/* Reports, Taxes and Expenses do not fit in the phone tab bar, so
          they get a row of shortcuts here where they are easy to reach. */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Link href="/expenses" className="card card-hover flex items-center gap-2 p-3 text-sm font-semibold">
          <ReceiptIcon className="h-4 w-4 shrink-0" /> Expenses
        </Link>
        <Link href="/reports" className="card card-hover flex items-center gap-2 p-3 text-sm font-semibold">
          <ChartIcon className="h-4 w-4 shrink-0" /> Reports
        </Link>
        <Link href="/taxes" className="card card-hover flex items-center gap-2 p-3 text-sm font-semibold">
          <TruckIcon className="h-4 w-4 shrink-0" /> Taxes
        </Link>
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
