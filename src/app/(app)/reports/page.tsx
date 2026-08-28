"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { getJobsInRange } from "@/lib/queries";
import {
  addDays,
  addMonths,
  endOfPeriod,
  formatDate,
  startOfMonth,
  startOfWeek,
  startOfYear,
  todayISO,
} from "@/lib/dates";
import { hoursNumber, money, plural } from "@/lib/format";
import { groupByPeriod, summarize } from "@/lib/stats";
import { stagger } from "@/lib/motion";
import type { PeriodKey } from "@/lib/types";


const PERIODS: { key: PeriodKey; label: string; unit: string }[] = [
  { key: "week", label: "Weekly", unit: "week" },
  { key: "month", label: "Monthly", unit: "month" },
  { key: "year", label: "Yearly", unit: "year" },
];

const SPANS = [
  { key: "recent", label: "Recent" },
  { key: "this-year", label: "This year" },
  { key: "all", label: "All time" },
];

/** How far back "Recent" reaches for each grouping. */
function spanStart(period: PeriodKey, today: string): string {
  if (period === "week") return addDays(startOfWeek(today), -7 * 11);
  if (period === "month") return addMonths(startOfMonth(today), -11);
  return `${Number(startOfYear(today).slice(0, 4)) - 4}-01-01`;
}

export default function ReportsPage() {
  const searchParams = useSearchParams();
  const period: PeriodKey = (["week", "month", "year"] as PeriodKey[]).includes(
    searchParams.get("period") as PeriodKey,
  )
    ? (searchParams.get("period") as PeriodKey)
    : "month";

  const span = SPANS.some((s) => s.key === searchParams.get("span"))
    ? (searchParams.get("span") as string)
    : "recent";

  const today = todayISO();
  const from =
    span === "all"
      ? null
      : span === "this-year"
        ? startOfYear(today)
        : spanStart(period, today);
  const to = span === "this-year" ? endOfPeriod(today, "year") : null;

  const LOADED = useData(async () => {
    const jobs = await getJobsInRange(from, to);
    return { jobs };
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

  const { jobs } = LOADED.data;
  const buckets = groupByPeriod(jobs, period);
  const totals = summarize(jobs);
  const unit = PERIODS.find((p) => p.key === period)?.unit ?? "month";
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.totals.billed));

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={
          from
            ? `${formatDate(from)} – ${formatDate(to ?? today)}`
            : "Everything you have logged"
        }
      />

      <div className="mb-5 flex flex-wrap gap-4">
        <div className="flex gap-2">
          {PERIODS.map((option) => (
            <Link
              key={option.key}
              href={`/reports?period=${option.key}&span=${span}`}
              className={`btn btn-sm ${option.key === period ? "btn-primary" : ""}`}
            >
              {option.label}
            </Link>
          ))}
        </div>
        <div className="flex gap-2">
          {SPANS.map((option) => (
            <Link
              key={option.key}
              href={`/reports?period=${period}&span=${option.key}`}
              className={`btn btn-sm ${option.key === span ? "btn-primary" : ""}`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          index={0}
          label="Hours"
          amount={totals.hours}
          format="hours"
          hint={plural(totals.jobCount, "job")}
        />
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
          label="Still owed"
          amount={totals.outstanding}
          format="money"
          tone={totals.outstanding > 0 ? "danger" : "default"}
        />
        <StatCard
          index={4}
          label={`Avg per ${unit}`}
          amount={buckets.length ? totals.billed / buckets.length : 0}
          format="money"
          hint={
            totals.avgRate === null
              ? "No hours logged"
              : `${money(totals.avgRate)}/hr overall`
          }
        />
      </div>

      {buckets.length === 0 ? (
        <EmptyState
          title="No jobs in this window"
          body="Switch to a wider span, or log some work and come back."
          action={
            <Link href="/jobs/new" className="btn btn-primary">
              Log a job
            </Link>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead style={{ backgroundColor: "rgb(var(--surface-2))" }}>
                <tr>
                  <th className="table-head w-[230px]">
                    {period === "week" ? "Week" : period === "month" ? "Month" : "Year"}
                  </th>
                  <th className="table-head w-[70px] text-right">Jobs</th>
                  <th className="table-head w-[80px] text-right">Hours</th>
                  <th className="table-head w-[110px] text-right">Billed</th>
                  <th className="table-head w-[110px] text-right">Collected</th>
                  <th className="table-head w-[110px] text-right">Owed</th>
                  <th className="table-head w-[90px] text-right">Avg hrs</th>
                  <th className="table-head w-[90px] text-right">Rate</th>
                  <th className="table-head">Split</th>
                </tr>
              </thead>
              <tbody className="divide-row">
                {buckets.map((bucket, index) => {
                  const bucketFrom =
                    period === "week"
                      ? bucket.key
                      : period === "month"
                        ? `${bucket.key}-01`
                        : `${bucket.key}-01-01`;
                  const bucketTo = endOfPeriod(bucketFrom, period);
                  const width = (bucket.totals.billed / peak) * 100;
                  const paidShare = bucket.totals.billed
                    ? (bucket.totals.collected / bucket.totals.billed) * 100
                    : 0;

                  return (
                    <tr
                      key={bucket.key}
                      className="row-hover anim-fade-up stagger-fast"
                      style={stagger(index)}
                    >
                      <td className="px-3 py-3 font-semibold">
                        <Link
                          href={`/jobs?from=${bucketFrom}&to=${bucketTo}`}
                          className="hover:underline"
                        >
                          {bucket.label}
                        </Link>
                      </td>
                      <td className="nums px-3 py-3 text-right">
                        {bucket.totals.jobCount}
                      </td>
                      <td className="nums px-3 py-3 text-right">
                        {hoursNumber(bucket.totals.hours)}
                      </td>
                      <td className="nums px-3 py-3 text-right font-semibold">
                        {money(bucket.totals.billed)}
                      </td>
                      <td
                        className="nums px-3 py-3 text-right"
                        style={{ color: "rgb(var(--ok))" }}
                      >
                        {money(bucket.totals.collected)}
                      </td>
                      <td
                        className="nums px-3 py-3 text-right font-semibold"
                        style={{
                          color:
                            bucket.totals.outstanding > 0
                              ? "rgb(var(--danger))"
                              : "rgb(var(--text-muted))",
                        }}
                      >
                        {money(bucket.totals.outstanding)}
                      </td>
                      <td className="nums muted px-3 py-3 text-right">
                        {hoursNumber(bucket.totals.avgHoursPerJob)}
                      </td>
                      <td className="nums muted px-3 py-3 text-right">
                        {bucket.totals.avgRate === null
                          ? "—"
                          : money(bucket.totals.avgRate)}
                      </td>
                      <td className="px-3 py-3">
                        {/* Bar length is billing volume; the green part is
                            what has actually landed in your pocket. Both
                            fills grow with scaleX, which the compositor
                            handles on its own thread. */}
                        <div
                          className="relative h-2.5 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: "rgb(var(--surface-2))" }}
                          title={`${money(bucket.totals.collected)} collected of ${money(bucket.totals.billed)}`}
                        >
                          <div
                            className="anim-grow-x absolute inset-y-0 left-0 rounded-full"
                            style={{
                              width: `${Math.max(width, 3)}%`,
                              backgroundColor: "rgb(var(--danger))",
                              animationDelay: `${Math.min(index, 12) * 45}ms`,
                            }}
                          />
                          <div
                            className="anim-grow-x absolute inset-y-0 left-0 rounded-full"
                            style={{
                              width: `${(Math.max(width, 3) * paidShare) / 100}%`,
                              backgroundColor: "rgb(var(--ok))",
                              animationDelay: `${Math.min(index, 12) * 45 + 120}ms`,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
