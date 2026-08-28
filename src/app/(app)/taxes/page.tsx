"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import { WarningIcon } from "@/components/icons";
import { getExpensesInRange, getJobsInRange, getSettings } from "@/lib/queries";
import { money, plural } from "@/lib/format";
import { stagger } from "@/lib/motion";
import { expensesByCategory, profit, summarize, summarizeExpenses } from "@/lib/stats";
import {
  QUARTERLY_DUE_LABELS,
  SET_ASIDE_RATE,
  estimateSelfEmploymentTax,
  mileageRateFor,
} from "@/lib/tax";
import { todayISO } from "@/lib/dates";


export default function TaxesPage() {
  const searchParams = useSearchParams();
  const thisYear = Number(todayISO().slice(0, 4));
  const parsed = Number.parseInt(searchParams.get("year") ?? "", 10);
  const year =
    Number.isFinite(parsed) && parsed >= 2000 && parsed <= thisYear + 1
      ? parsed
      : thisYear;

  const from = `${year}-01-01`;
  const to = `${year}-12-31`;

  const LOADED = useData(async () => {
    const [jobs, expenses, settings] = await Promise.all([
    getJobsInRange(from, to),
    getExpensesInRange(from, to),
    getSettings(),
    ]);
    return { jobs, expenses, settings };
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

  const { jobs, expenses, settings } = LOADED.data;

  const income = summarize(jobs);
  const spend = summarizeExpenses(expenses);
  const result = profit(income, spend);
  const byCategory = expensesByCategory(expenses);

  // Net profit for tax purposes uses the deductible share, not raw spend.
  const netForTax = Math.round((income.collected - spend.deductible) * 100) / 100;
  const seTax = estimateSelfEmploymentTax(netForTax, year);
  const setAside = Math.max(0, Math.round(netForTax * SET_ASIDE_RATE * 100) / 100);

  const rate = mileageRateFor(year);
  const hasMileage = expenses.some((e) => e.category === "mileage");
  const hasVehicle = expenses.some((e) => e.category === "vehicle");

  const years = Array.from({ length: 5 }, (_, i) => thisYear - i);
  const nothingYet = jobs.length === 0 && expenses.length === 0;

  return (
    <>
      <PageHeader
        title="Taxes"
        subtitle={`Everything you earned and spent in ${year}, grouped the way the tax form asks for it.`}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {years.map((option) => (
          <Link
            key={option}
            href={`/taxes?year=${option}`}
            className={`btn btn-sm ${option === year ? "btn-primary" : ""}`}
          >
            {option}
          </Link>
        ))}
      </div>

      {nothingYet ? (
        <EmptyState
          title={`Nothing logged for ${year}`}
          body="Once you have jobs and expenses in the log, this page adds them up and sorts the spending into the categories a Schedule C asks for."
          action={
            <Link href="/expenses/new" className="btn btn-primary">
              Add an expense
            </Link>
          }
        />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              index={0}
              label="Money collected"
              amount={income.collected}
              format="money"
              hint={`${plural(income.paidCount, "paid job")}`}
              tone="ok"
            />
            <StatCard
              index={1}
              label="Business expenses"
              amount={spend.deductible}
              format="money"
              hint={
                spend.deductible === spend.spent
                  ? plural(spend.count, "expense")
                  : `${money(spend.spent)} spent, business share only`
              }
              tone="danger"
            />
            <StatCard
              index={2}
              label="Net profit"
              amount={netForTax}
              format="money"
              hint="Collected minus business expenses"
              tone={netForTax >= 0 ? "primary" : "danger"}
            />
            <StatCard
              index={3}
              label="Consider setting aside"
              amount={setAside}
              format="money"
              hint={`Rough 30% guide · self-employment tax alone is about ${money(seTax)}`}
            />
          </div>

          {income.outstanding > 0 && (
            <p className="muted mb-6 text-sm">
              A further{" "}
              <strong style={{ color: "rgb(var(--danger))" }}>
                {money(income.outstanding)}
              </strong>{" "}
              was billed in {year} but has not been paid yet, so it is not
              counted above.{" "}
              <Link href="/owed" className="link">
                Chase it up
              </Link>
              .
            </p>
          )}

          {hasMileage && hasVehicle && (
            <div
              className="card mb-6 flex items-start gap-3 p-4"
              style={{ borderColor: "rgb(var(--warn) / 0.5)" }}
            >
              <WarningIcon
                className="mt-0.5 h-5 w-5 shrink-0"
                // Colour comes from the wrapper below.
              />
              <div className="text-sm">
                <p className="font-semibold" style={{ color: "rgb(var(--warn))" }}>
                  You have logged both mileage and gas this year
                </p>
                <p className="muted mt-1">
                  These are two different ways of claiming the same truck, and
                  you pick one for the year. The mileage rate already covers
                  fuel and wear, so logging both counts the same driving twice.
                  Worth sorting out before you file.
                </p>
              </div>
            </div>
          )}

          {spend.miles > 0 && (
            <div className="card mb-6 p-4">
              <p className="label">Mileage</p>
              <p className="nums mt-1 text-xl font-bold">
                {spend.miles} miles
              </p>
              <p className="muted mt-1 text-sm">
                Logged at {money(settings.mileage_rate)} a mile. The IRS
                standard rate for {year} is {money(rate.rate)}
                {rate.exact ? "" : " (carried forward — the rate for this year is not published in the app yet)"}
                . You can change your rate in{" "}
                <Link href="/settings" className="link">
                  Settings
                </Link>
                .
              </p>
            </div>
          )}

          <section className="mb-8">
            <h2 className="mb-3 text-lg font-semibold tracking-tight">
              Where the money went
            </h2>

            {byCategory.length === 0 ? (
              <EmptyState
                title="No expenses logged for this year"
                body="Add what you spend on materials, supplies and the truck and it gets sorted into these categories automatically."
                action={
                  <Link href="/expenses/new" className="btn btn-primary">
                    Add an expense
                  </Link>
                }
              />
            ) : (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-sm">
                    <thead style={{ backgroundColor: "rgb(var(--surface-2))" }}>
                      <tr>
                        <th className="table-head">Category</th>
                        <th className="table-head">Schedule C</th>
                        <th className="table-head w-[80px] text-right">Items</th>
                        <th className="table-head w-[120px] text-right">Spent</th>
                        <th className="table-head w-[140px] text-right">
                          Business share
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-row">
                      {byCategory.map((row, index) => (
                        <tr
                          key={row.key}
                          className="row-hover anim-fade-up stagger-fast"
                          style={stagger(index)}
                        >
                          <td className="px-3 py-3 font-semibold">
                            <Link
                              href={`/expenses?category=${row.key}&range=this-year`}
                              className="hover:underline"
                            >
                              {row.label}
                            </Link>
                          </td>
                          <td className="muted px-3 py-3 text-xs">
                            {row.scheduleC}
                          </td>
                          <td className="nums px-3 py-3 text-right">
                            {row.totals.count}
                          </td>
                          <td className="nums px-3 py-3 text-right font-semibold">
                            {money(row.totals.spent)}
                          </td>
                          <td className="nums px-3 py-3 text-right">
                            {money(row.totals.deductible)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ backgroundColor: "rgb(var(--surface-2))" }}>
                        <td className="px-3 py-3 font-bold" colSpan={3}>
                          Total
                        </td>
                        <td className="nums px-3 py-3 text-right font-bold">
                          {money(spend.spent)}
                        </td>
                        <td className="nums px-3 py-3 text-right font-bold">
                          {money(spend.deductible)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-semibold tracking-tight">
              If you pay quarterly
            </h2>
            <p className="muted mt-1 text-sm">
              Self-employed people usually pay estimated tax four times a year
              rather than once. For {year} the usual due dates are:
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {QUARTERLY_DUE_LABELS.map((label) => (
                <li key={label} className="chip chip-neutral">
                  {label}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <p className="muted mt-6 text-xs leading-relaxed">
        This screen adds up what you logged and sorts it into the categories a
        US Schedule C uses. It is bookkeeping, not tax advice, and the
        set-aside figure is a rough rule of thumb rather than a calculation of
        what you owe. What you can actually claim depends on your situation —
        take these totals to whoever does your taxes.
      </p>
    </>
  );
}
