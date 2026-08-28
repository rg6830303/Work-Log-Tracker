"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ExpensesTable } from "@/components/ExpensesTable";
import { EmptyState, PageHeader, Pagination, StatCard } from "@/components/ui";
import { PlusIcon, SearchIcon } from "@/components/icons";
import {
  getCustomers,
  getExpenses,
  parseExpenseFilters,
} from "@/lib/queries";
import { money, plural } from "@/lib/format";
import { EXPENSE_GROUPS, categoriesInGroup } from "@/lib/tax";
import type { ExpenseFilters } from "@/lib/types";


const RANGES = [
  { value: "", label: "All time" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "last-30", label: "Last 30 days" },
  { value: "last-90", label: "Last 90 days" },
  { value: "this-year", label: "This year" },
  { value: "last-year", label: "Last year" },
];

/** Rebuilds the query string, dropping anything left at its default. */
function expensesHref(
  filters: ExpenseFilters,
  overrides: Partial<ExpenseFilters> = {},
): string {
  const merged = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (merged.q) params.set("q", merged.q);
  if (merged.category !== "all") params.set("category", merged.category);
  if (merged.customerId) params.set("customer", merged.customerId);
  if (merged.range) params.set("range", merged.range);
  if (merged.from) params.set("from", merged.from);
  if (merged.to) params.set("to", merged.to);
  if (merged.page > 1) params.set("page", String(merged.page));
  const query = params.toString();
  return query ? `/expenses?${query}` : "/expenses";
}

export default function ExpensesPage() {
  const searchParams = useSearchParams();
  const paramsObject = Object.fromEntries(searchParams.entries());
  const rowId = searchParams.get("id") ?? "";
  const filters = parseExpenseFilters(paramsObject);
  const LOADED = useData(async () => {
    const [result, customers] = await Promise.all([
    getExpenses(filters),
    getCustomers(),
    ]);
    return { result, customers };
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

  const { result, customers } = LOADED.data;
  const { expenses, totals, matched, page, pageCount, capped } = result;

  return (
    <>
      <PageHeader
        title="Expenses"
        subtitle="What the work cost you — supplies, gas, tools and the rest."
        actions={
          <Link href="/expenses/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> Add expense
          </Link>
        }
      />

      <form method="get" action="/expenses" className="card mb-5 space-y-3 p-4">
        <input type="hidden" name="page" value="1" />

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              placeholder="Search supplier or notes"
              className="input pl-9"
              aria-label="Search expenses"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <select
            name="category"
            defaultValue={filters.category}
            className="input"
            aria-label="Category"
          >
            <option value="all">All categories</option>
            {EXPENSE_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {categoriesInGroup(group).map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <select
            name="customer"
            defaultValue={filters.customerId ?? ""}
            className="input"
            aria-label="Customer"
          >
            <option value="">All customers</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>

          <select
            name="range"
            defaultValue={filters.range ?? ""}
            className="input"
            aria-label="Date range"
          >
            {RANGES.map((range) => (
              <option key={range.value} value={range.value}>
                {range.label}
              </option>
            ))}
          </select>

          <button type="submit" className="btn btn-primary">
            Apply
          </button>

          <Link href="/expenses" className="btn">
            Clear
          </Link>
        </div>

        <p className="muted text-sm">
          {matched} {matched === 1 ? "expense" : "expenses"} matched
        </p>
      </form>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          index={0}
          label="Spent"
          amount={totals.spent}
          format="money"
          hint={plural(totals.count, "expense")}
          tone="danger"
        />
        <StatCard
          index={1}
          label="Business share"
          amount={totals.deductible}
          format="money"
          hint="What counts as a business expense"
        />
        <StatCard
          index={2}
          label="Owed back to you"
          amount={totals.awaitingReimbursement}
          format="money"
          hint="Bought for a customer, not repaid yet"
          tone={totals.awaitingReimbursement > 0 ? "primary" : "default"}
        />
        <StatCard
          index={3}
          label="Miles logged"
          value={`${totals.miles}`}
          hint="Claimed at your mileage rate"
        />
      </div>

      {capped && (
        <p className="muted mb-4 text-xs">
          Showing the most recent 2,000 matching expenses. Narrow the date
          range to include older ones.
        </p>
      )}

      {expenses.length ? (
        <>
          <ExpensesTable expenses={expenses} />
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(target) => expensesHref(filters, { page: target })}
          />
        </>
      ) : (
        <EmptyState
          title={matched === 0 && !filters.q ? "No expenses yet" : "Nothing matches"}
          body={
            matched === 0 && !filters.q
              ? "Log what you spend on supplies, gas and tools and it lands here — grouped ready for tax time."
              : "Try widening the date range or clearing the filters."
          }
          action={
            <Link href="/expenses/new" className="btn btn-primary">
              <PlusIcon className="h-4 w-4" /> Add expense
            </Link>
          }
        />
      )}

      <p className="muted mt-6 text-xs">
        Totals shown here are {money(totals.spent)} spent in the current
        filter. See <Link href="/taxes" className="link">Taxes</Link> for the
        year-by-year breakdown.
      </p>
    </>
  );
}
