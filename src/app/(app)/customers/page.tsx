import Link from "next/link";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { getCustomers, getJobsInRange } from "@/lib/queries";
import { ageLabel, formatDate, todayISO } from "@/lib/dates";
import { hoursNumber, initials, money, plural } from "@/lib/format";
import { customerBalances, EMPTY_TOTALS, type CustomerBalance } from "@/lib/stats";
import { stagger } from "@/lib/motion";

export const metadata: Metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

const SORTS = [
  { key: "owed", label: "Owes the most" },
  { key: "name", label: "Name" },
  { key: "recent", label: "Most recent job" },
  { key: "billed", label: "Lifetime billed" },
];

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { sort?: string };
}) {
  const sort = SORTS.some((s) => s.key === searchParams.sort)
    ? (searchParams.sort as string)
    : "owed";

  const [customers, jobs] = await Promise.all([
    getCustomers(),
    getJobsInRange(),
  ]);

  const balancesById = new Map(
    customerBalances(jobs).map((balance) => [balance.customerId, balance]),
  );

  // Customers with no jobs yet still belong in the list.
  const rows: CustomerBalance[] = customers.map(
    (customer) =>
      balancesById.get(customer.id) ?? {
        customerId: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        totals: EMPTY_TOTALS,
        jobs: [],
        oldestUnpaidDate: null,
        lastJobDate: null,
      },
  );

  rows.sort((a, b) => {
    switch (sort) {
      case "name":
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      case "recent":
        return (b.lastJobDate ?? "").localeCompare(a.lastJobDate ?? "");
      case "billed":
        return b.totals.billed - a.totals.billed;
      case "owed":
      default:
        if (b.totals.outstanding !== a.totals.outstanding) {
          return b.totals.outstanding - a.totals.outstanding;
        }
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    }
  });

  const today = todayISO();

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={`${plural(rows.length, "customer")} on the books`}
        actions={
          <Link href="/customers/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> Add customer
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {SORTS.map((option) => (
          <Link
            key={option.key}
            href={`/customers?sort=${option.key}`}
            className={`btn btn-sm ${option.key === sort ? "btn-primary" : ""}`}
          >
            {option.label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No customers yet"
          body="Customers are created automatically the first time you log a job for them, or you can add one here."
          action={
            <Link href="/customers/new" className="btn btn-primary">
              Add customer
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row, index) => (
            <li key={row.customerId}>
              <Link
                href={`/customers/${row.customerId}`}
                className="card card-hover anim-fade-up stagger-fast block h-full p-4"
                style={{
                  ...stagger(index),
                  ...(row.totals.outstanding > 0
                    ? { borderColor: "rgb(var(--danger) / 0.4)" }
                    : {}),
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                    style={{
                      backgroundColor: "rgb(var(--primary-soft))",
                      color: "rgb(var(--primary))",
                    }}
                  >
                    {initials(row.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{row.name}</p>
                    <p className="muted truncate text-xs">
                      {row.lastJobDate
                        ? `Last job ${formatDate(row.lastJobDate)}`
                        : "No jobs logged yet"}
                    </p>
                  </div>
                </div>

                <dl className="nums mt-4 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <dt className="muted text-[11px] uppercase tracking-wide">Jobs</dt>
                    <dd className="font-semibold">{row.totals.jobCount}</dd>
                  </div>
                  <div>
                    <dt className="muted text-[11px] uppercase tracking-wide">Hours</dt>
                    <dd className="font-semibold">{hoursNumber(row.totals.hours)}</dd>
                  </div>
                  <div>
                    <dt className="muted text-[11px] uppercase tracking-wide">Billed</dt>
                    <dd className="font-semibold">{money(row.totals.billed)}</dd>
                  </div>
                </dl>

                {row.totals.outstanding > 0 ? (
                  <p
                    className="nums mt-3 rounded-lg px-3 py-2 text-center text-sm font-bold"
                    style={{
                      backgroundColor: "rgb(var(--danger-soft))",
                      color: "rgb(var(--danger))",
                    }}
                  >
                    Owes {money(row.totals.outstanding)}
                    {row.oldestUnpaidDate && (
                      <span className="font-medium">
                        {" "}
                        · {ageLabel(row.oldestUnpaidDate, today)} old
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="muted mt-3 text-center text-sm">Paid up</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
