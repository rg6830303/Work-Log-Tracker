import Link from "next/link";
import { setExpenseReimbursed } from "@/lib/mutations";
import { SubmitButton } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { formatDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { stagger } from "@/lib/motion";
import { categoryDef } from "@/lib/tax";
import type { ExpenseWithLinks } from "@/lib/types";

export function ExpensesTable({
  expenses,
}: {
  expenses: ExpenseWithLinks[];
}) {
  return (
    <>
      {/* Desktop */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full border-collapse text-sm">
          <thead style={{ backgroundColor: "rgb(var(--surface-2))" }}>
            <tr>
              <th className="table-head w-[124px]">Date</th>
              <th className="table-head w-[170px]">Category</th>
              <th className="table-head">What / where</th>
              <th className="table-head w-[150px]">Job or customer</th>
              <th className="table-head w-[110px] text-right">Amount</th>
              <th className="table-head w-[150px] text-right">Owed back</th>
            </tr>
          </thead>
          <tbody className="divide-row">
            {expenses.map((expense, index) => {
              const info = categoryDef(expense.category);
              const owedBack = expense.billable && !expense.reimbursed;

              return (
                <tr
                  key={expense.id}
                  className="row-hover anim-fade-up stagger-fast align-top"
                  style={stagger(index)}
                >
                  <td className="nums px-3 py-3 font-medium">
                    <Link
                      href={`/expenses/edit/?id=${expense.id}`}
                      className="hover:underline"
                    >
                      {formatDate(expense.expense_date)}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span className="chip chip-neutral">{info.label}</span>
                  </td>
                  <td className="px-3 py-3">
                    {expense.vendor && (
                      <p className="font-medium">{expense.vendor}</p>
                    )}
                    {expense.notes && (
                      <p className="muted line-clamp-2 text-xs">
                        {expense.notes}
                      </p>
                    )}
                    {expense.category === "mileage" && expense.miles !== null && (
                      <p className="muted nums text-xs">{expense.miles} miles</p>
                    )}
                    {!expense.vendor && !expense.notes &&
                      expense.category !== "mileage" && (
                        <span className="muted">—</span>
                      )}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    {expense.job ? (
                      <Link
                        href={`/jobs/edit/?id=${expense.job.id}`}
                        className="link block truncate"
                      >
                        Job {formatDate(expense.job.job_date)}
                      </Link>
                    ) : null}
                    {expense.customer ? (
                      <Link
                        href={`/customers/view/?id=${expense.customer.id}`}
                        className="link block truncate"
                      >
                        {expense.customer.name}
                      </Link>
                    ) : null}
                    {!expense.job && !expense.customer && (
                      <span className="muted">Overhead</span>
                    )}
                  </td>
                  <td className="nums px-3 py-3 text-right font-semibold">
                    {money(expense.amount)}
                    {Number(expense.deductible_pct) < 100 && (
                      <span className="muted block text-xs font-normal">
                        {expense.deductible_pct}% business
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right">
                    {expense.billable ? (
                      <ReimburseToggle expense={expense} />
                    ) : (
                      <span className="muted text-xs">—</span>
                    )}
                    {owedBack && (
                      <span
                        className="nums mt-1 block text-xs font-semibold"
                        style={{ color: "rgb(var(--warn))" }}
                      >
                        {money(expense.amount)} owed back
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <ul className="space-y-3 md:hidden">
        {expenses.map((expense, index) => {
          const info = categoryDef(expense.category);
          const owedBack = expense.billable && !expense.reimbursed;

          return (
            <li
              key={expense.id}
              className="card card-hover anim-fade-up stagger-fast p-4"
              style={stagger(index)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/expenses/edit/?id=${expense.id}`}
                    className="block truncate font-semibold"
                  >
                    {expense.vendor ?? info.label}
                  </Link>
                  <p className="nums muted text-xs">
                    {formatDate(expense.expense_date)}
                  </p>
                </div>
                <p className="nums shrink-0 text-lg font-bold">
                  {money(expense.amount)}
                </p>
              </div>

              {expense.notes && (
                <p className="mt-2 line-clamp-2 text-sm">{expense.notes}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="chip chip-neutral">{info.label}</span>
                {expense.category === "mileage" && expense.miles !== null && (
                  <span className="chip chip-neutral nums">
                    {expense.miles} mi
                  </span>
                )}
                {owedBack && (
                  <span className="chip chip-warn">Owed back</span>
                )}
              </div>

              {expense.billable && (
                <div className="mt-3">
                  <ReimburseToggle expense={expense} full />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ReimburseToggle({
  expense,
  full = false,
}: {
  expense: ExpenseWithLinks;
  full?: boolean;
}) {
  return (
    <ActionForm action={setExpenseReimbursed} className={full ? "w-full" : undefined}>
      <input type="hidden" name="id" value={expense.id} />
      <input
        type="hidden"
        name="reimbursed"
        value={expense.reimbursed ? "false" : "true"}
      />
      <SubmitButton
        className={`btn btn-sm ${full ? "w-full" : ""} ${
          expense.reimbursed ? "" : "btn-primary"
        }`}
        pendingLabel="…"
        title={
          expense.reimbursed
            ? "Move back to waiting for repayment"
            : "Mark as paid back by the customer"
        }
      >
        {expense.reimbursed ? "Paid back" : "Mark repaid"}
      </SubmitButton>
    </ActionForm>
  );
}
