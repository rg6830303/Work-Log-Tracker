import Link from "next/link";
import type { Metadata } from "next";
import { JobsTable } from "@/components/JobsTable";
import { JobFiltersBar } from "@/components/JobFilters";
import { EmptyState, PageHeader, Pagination, StatCard } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { getCustomers, getJobs, parseFilters } from "@/lib/queries";
import { jobsHref, sortHref } from "@/lib/urls";
import { hoursNumber, money, plural } from "@/lib/format";
import type { SortKey } from "@/lib/types";

export const metadata: Metadata = { title: "All jobs" };
export const dynamic = "force-dynamic";

const SORTABLE: { key: SortKey; label: string }[] = [
  { key: "date", label: "Date" },
  { key: "customer", label: "Customer" },
  { key: "hours", label: "Hours" },
  { key: "amount", label: "Amount" },
];

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const filters = parseFilters(searchParams);
  const [result, customers] = await Promise.all([getJobs(filters), getCustomers()]);
  const { jobs, totals, matched, page, pageCount, capped } = result;

  const sortLinks = SORTABLE.map(({ key, label }) => ({
    key,
    label,
    href: sortHref(filters, key),
  }));

  return (
    <>
      <PageHeader
        title="All jobs"
        subtitle="Every entry in your log. Filter it, sort it, settle it."
        actions={
          <Link href="/jobs/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> Log a job
          </Link>
        }
      />

      <JobFiltersBar
        filters={filters}
        customers={customers}
        resultCount={matched}
      />

      {/* Totals track the filters, so any slice of the log gets its own maths. */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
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
          hint={`${totals.paidCount} paid`}
          tone="ok"
        />
        <StatCard
          index={3}
          label="Still owed"
          amount={totals.outstanding}
          format="money"
          hint={`${totals.unpaidCount} unpaid`}
          tone={totals.outstanding > 0 ? "danger" : "default"}
        />
        <StatCard
          index={4}
          label="Avg hours / job"
          amount={totals.avgHoursPerJob}
          format="hours"
          hint={
            totals.avgRate === null ? "No hours logged" : `${money(totals.avgRate)}/hr`
          }
        />
      </div>

      {capped && (
        <p className="muted mb-4 text-xs">
          Showing the most recent 2,000 matching jobs. Narrow the date range to
          include older work.
        </p>
      )}

      {jobs.length ? (
        <>
          <JobsTable
            jobs={jobs}
            sortLinks={sortLinks}
            activeSort={filters.sort}
            activeDir={filters.dir}
          />
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(target) => jobsHref(filters, { page: target })}
          />
        </>
      ) : (
        <EmptyState
          title="Nothing matches those filters"
          body="Try widening the date range, clearing the search box, or switching the status back to all jobs."
          action={
            <Link href="/jobs" className="btn">
              Clear filters
            </Link>
          }
        />
      )}
    </>
  );
}
