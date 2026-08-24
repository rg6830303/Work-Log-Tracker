"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import {
  createExpense,
  deleteExpense,
  updateExpense,
} from "@/app/actions/expenses";
import { IDLE } from "@/lib/action-state";
import { parseMoneyInput } from "@/lib/parse";
import { money } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import {
  EXPENSE_GROUPS,
  categoriesInGroup,
  categoryDef,
  mileageAmount,
} from "@/lib/tax";
import type {
  Customer,
  ExpenseCategory,
  ExpenseWithLinks,
  JobWithCustomer,
} from "@/lib/types";

export function ExpenseForm({
  customers,
  jobs,
  expense,
  mileageRate,
  defaultJobId,
  defaultCustomerId,
}: {
  customers: Customer[];
  jobs: JobWithCustomer[];
  expense?: ExpenseWithLinks;
  mileageRate: number;
  defaultJobId?: string;
  defaultCustomerId?: string;
}) {
  const isEdit = Boolean(expense);
  const [state, formAction] = useFormState(
    isEdit ? updateExpense : createExpense,
    IDLE,
  );

  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "materials",
  );
  const [amountText, setAmountText] = useState(
    expense && expense.category !== "mileage" ? trim(expense.amount) : "",
  );
  const [milesText, setMilesText] = useState(
    expense?.miles !== null && expense?.miles !== undefined
      ? trim(expense.miles)
      : "",
  );
  const [billable, setBillable] = useState(expense?.billable ?? false);

  const info = categoryDef(category);
  const isMileage = category === "mileage";

  const milesValue = Number(milesText.replace(/,/g, ""));
  const mileageValue =
    isMileage && Number.isFinite(milesValue) && milesValue > 0
      ? mileageAmount(milesValue, mileageRate)
      : null;

  const parsedAmount = parseMoneyInput(amountText);

  // Changing category resets the business-use share to that category's
  // default — meals are 50%, everything else 100% — unless the user has
  // already typed something else for this entry.
  const defaultPct = info.deductiblePercent;
  const pctKey = useMemo(() => `${category}-${defaultPct}`, [category, defaultPct]);

  return (
    <div className="space-y-4">
      <form action={formAction} className="card space-y-5 p-5">
        {isEdit && <input type="hidden" name="id" value={expense!.id} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="expense_date">
            <input
              id="expense_date"
              name="expense_date"
              type="date"
              required
              className="input"
              defaultValue={expense?.expense_date ?? todayISO()}
            />
          </Field>

          <Field label="What kind of expense" htmlFor="category" hint={info.hint}>
            <select
              id="category"
              name="category"
              className="input"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ExpenseCategory)
              }
            >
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
          </Field>
        </div>

        {isMileage ? (
          <Field
            label="Miles driven"
            htmlFor="miles"
            hint={
              mileageValue !== null
                ? `${money(mileageValue)} at ${money(mileageRate)} a mile — change the rate in Settings`
                : `Claimed at ${money(mileageRate)} a mile. Do not also log the gas for these miles.`
            }
          >
            <input
              id="miles"
              name="miles"
              inputMode="decimal"
              className="input nums"
              value={milesText}
              onChange={(event) => setMilesText(event.target.value)}
              placeholder="42"
            />
          </Field>
        ) : (
          <Field
            label="Amount"
            htmlFor="amount"
            hint={
              amountText && parsedAmount === null
                ? "Numbers only, e.g. 62 or $1,240.50."
                : "What it cost you, including tax."
            }
          >
            <input
              id="amount"
              name="amount"
              inputMode="decimal"
              className="input nums"
              value={amountText}
              onChange={(event) => setAmountText(event.target.value)}
              placeholder="62.40"
            />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Where from" htmlFor="vendor" hint="The shop or supplier.">
            <input
              id="vendor"
              name="vendor"
              className="input"
              defaultValue={expense?.vendor ?? ""}
              placeholder="City Plumbing Supply"
            />
          </Field>

          <Field
            label="Business use"
            htmlFor="deductible_pct"
            hint={
              defaultPct === 100
                ? "Leave at 100 unless part of this was personal."
                : `${defaultPct}% is the usual share for ${info.label.toLowerCase()}.`
            }
          >
            <input
              key={pctKey}
              id="deductible_pct"
              name="deductible_pct"
              inputMode="numeric"
              className="input nums"
              defaultValue={
                isEdit ? trim(expense!.deductible_pct) : String(defaultPct)
              }
              placeholder={String(defaultPct)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Customer (optional)"
            htmlFor="customer_id"
            hint="Only if this was bought for someone in particular."
          >
            <select
              id="customer_id"
              name="customer_id"
              className="input"
              defaultValue={expense?.customer_id ?? defaultCustomerId ?? ""}
            >
              <option value="">Not for a specific customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Job (optional)"
            htmlFor="job_id"
            hint="Attach it to a job to see that job's real profit."
          >
            <select
              id="job_id"
              name="job_id"
              className="input"
              defaultValue={expense?.job_id ?? defaultJobId ?? ""}
            >
              <option value="">Not tied to one job</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.job_date} · {job.customer?.name ?? "Unknown"}
                  {job.description ? ` · ${job.description.slice(0, 40)}` : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Notes"
          htmlFor="notes"
          hint="Enough that the receipt still makes sense next March."
        >
          <textarea
            id="notes"
            name="notes"
            rows={3}
            className="input resize-y"
            defaultValue={expense?.notes ?? ""}
            placeholder="Two lengths of 40mm waste and a tub of solvent weld"
          />
        </Field>

        <div
          className="space-y-3 rounded-lg p-4"
          style={{ backgroundColor: "rgb(var(--surface-2))" }}
        >
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name="billable"
              checked={billable}
              onChange={(event) => setBillable(event.target.checked)}
              className="h-5 w-5 rounded"
            />
            <span className="text-sm font-semibold">
              The customer is paying me back for this
            </span>
          </label>

          {billable && (
            <label className="flex cursor-pointer items-center gap-3 pl-8">
              <input
                type="checkbox"
                name="reimbursed"
                defaultChecked={expense?.reimbursed ?? false}
                className="h-5 w-5 rounded"
              />
              <span className="text-sm font-medium">
                They have already paid it back
              </span>
            </label>
          )}
        </div>

        <p className="muted text-xs">
          Goes on Schedule C, line {info.line} — {info.lineLabel}.
        </p>

        {state.error && <ErrorNote>{state.error}</ErrorNote>}

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton>
            {isEdit ? "Save changes" : "Save expense"}
          </SubmitButton>
          {!isEdit && (
            <SubmitButton
              className="btn"
              name="another"
              value="true"
              pendingLabel="Saving…"
            >
              Save &amp; add another
            </SubmitButton>
          )}
          <Link href="/expenses" className="btn">
            Cancel
          </Link>
        </div>
      </form>

      {isEdit && (
        <form action={deleteExpense} className="flex justify-end">
          <input type="hidden" name="id" value={expense!.id} />
          <ConfirmSubmit
            message="Delete this expense for good? This cannot be undone."
            pendingLabel="Deleting…"
          >
            Delete expense
          </ConfirmSubmit>
        </form>
      )}
    </div>
  );
}

function trim(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return String(Math.round(n * 100) / 100);
}
