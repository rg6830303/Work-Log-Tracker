"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { PinIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { getArchivedCustomers, getCustomers, getJobsInRange } from "@/lib/queries";
import { ageLabel, formatDate, todayISO } from "@/lib/dates";
import { hoursNumber, initials, money, plural } from "@/lib/format";
import { customerBalances, EMPTY_TOTALS, type CustomerBalance } from "@/lib/stats";
import { stagger } from "@/lib/motion";


const SORTS = [
  { key: "owed", label: "Owes the most" },
  { key: "name", label: "Name" },
  { key: "recent", label: "Most recent job" },
  { key: "billed", label: "Lifetime billed" },
];

export default function CustomersPage() {
  const searchParams = useSearchParams();
  const sort = SORTS.some((s) => s.key === searchParams.get("sort"))
    ? (searchParams.get("sort") as string)
    : "owed";

  const LOADED = useData(async () => {
    const [customers, jobs, archived] = await Promise.all([
    getCustomers(),
    getJobsInRange(),
    getArchivedCustomers(),
    ]);
    return { customers, jobs, archived };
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

  const { customers, jobs, archived } = LOADED.data;

  // Pinned state lives on the customer row, not on the rolled-up balance.
  const pinnedById = new Map(customers.map((c) => [c.id, c.pinned]));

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
    // Pinned customers stay at the top whatever the sort.
    const aPinned = pinnedById.get(a.customerId) ?? false;
    const bPinned = pinnedById.get(b.customerId) ?? false;
    if (aPinned !== bPinned) return aPinned ? -1 : 1;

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
          <>
            {archived.length > 0 && (
              <Link href="/customers/trash" className="btn">
                <TrashIcon className="h-4 w-4" /> Trash ({archived.length})
              </Link>
            )}
            <Link href="/customers/new" className="btn btn-primary">
              <PlusIcon className="h-4 w-4" /> Add customer
            </Link>
          </>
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
                href={`/customers/view/?id=${row.customerId}`}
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
                    <p className="flex items-center gap-1.5 truncate font-semibold">
                      {pinnedById.get(row.customerId) && (
                        <PinIcon
                          className="h-3.5 w-3.5 shrink-0"
                          // Pinned customers are never auto-archived.
                        />
                      )}
                      {row.name}
                    </p>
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
