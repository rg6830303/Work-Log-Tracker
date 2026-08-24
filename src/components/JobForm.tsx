"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { createJob, deleteJob, updateJob } from "@/app/actions/jobs";
import { IDLE } from "@/lib/action-state";
import { parseHoursInput, parseMoneyInput } from "@/lib/parse";
import { money } from "@/lib/format";
import { todayISO } from "@/lib/dates";
import type { Customer, JobWithCustomer, Settings } from "@/lib/types";

export function JobForm({
  customers,
  job,
  defaultCustomerId,
  settings,
}: {
  customers: Customer[];
  job?: JobWithCustomer;
  defaultCustomerId?: string;
  settings: Settings;
}) {
  const isEdit = Boolean(job);
  const [state, formAction] = useFormState(isEdit ? updateJob : createJob, IDLE);

  /**
   * Mirrors the server rule: a required field only binds on a new job, or
   * on an existing one that already had a value. Otherwise switching
   * "address required" on would make every old job impossible to edit.
   */
  const binds = (hadValue: boolean) => !isEdit || hadValue;

  const initialCustomer =
    job?.customer?.name ??
    customers.find((c) => c.id === defaultCustomerId)?.name ??
    "";

  const [customerName, setCustomerName] = useState(initialCustomer);
  const [hoursText, setHoursText] = useState(
    job ? stripTrailingZeros(job.hours) : "",
  );
  const [amountText, setAmountText] = useState(
    job ? stripTrailingZeros(job.amount) : "",
  );
  const [paid, setPaid] = useState(job?.paid ?? false);
  // Once the amount has been typed in by hand, the rate must never
  // overwrite it — including when the hours are corrected afterwards.
  const [amountTouched, setAmountTouched] = useState(Boolean(job));

  // Case-insensitive match against a known customer, so re-typing an
  // existing name reuses their record instead of creating a twin.
  const matchedCustomer = useMemo(() => {
    const needle = customerName.trim().toLowerCase();
    if (!needle) return null;
    return customers.find((c) => c.name.trim().toLowerCase() === needle) ?? null;
  }, [customerName, customers]);

  const parsedHours = parseHoursInput(hoursText);
  const parsedAmount = parseMoneyInput(amountText);
  const liveRate =
    parsedHours && parsedAmount && parsedHours > 0
      ? parsedAmount / parsedHours
      : null;

  return (
    <div className="space-y-4">
      <form action={formAction} className="card space-y-5 p-5">
        {isEdit && <input type="hidden" name="id" value={job!.id} />}
        {matchedCustomer && (
          <input type="hidden" name="customer_id" value={matchedCustomer.id} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Customer"
            htmlFor="customer_name"
            hint={
              matchedCustomer
                ? "Existing customer — this job joins their ledger."
                : customerName.trim()
                  ? "New customer — they will be created when you save."
                  : "Type a name, or pick one you have used before."
            }
          >
            <input
              id="customer_name"
              name="customer_name"
              list="customer-options"
              required
              autoComplete="off"
              className="input"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Dave Miller"
            />
            <datalist id="customer-options">
              {customers.map((customer) => (
                <option key={customer.id} value={customer.name} />
              ))}
            </datalist>
          </Field>

          <Field label="Date of work" htmlFor="job_date">
            <input
              id="job_date"
              name="job_date"
              type="date"
              required
              className="input"
              defaultValue={job?.job_date ?? todayISO()}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Hours worked"
            htmlFor="hours"
            hint={
              hoursText && parsedHours === null
                ? "Try 7.5, 7:30 or 7h 30m."
                : parsedHours
                  ? `= ${parsedHours} hours`
                  : "Accepts 7.5, 7:30 or 7h 30m."
            }
          >
            <input
              id="hours"
              name="hours"
              inputMode="decimal"
              required={settings.require_hours && binds(Number(job?.hours) > 0)}
              className="input nums"
              value={hoursText}
              onChange={(e) => {
                const next = e.target.value;
                setHoursText(next);

                // Suggest the amount from your usual rate, but only while
                // the amount box is still untouched.
                const rate = settings.default_hourly_rate;
                if (rate && !amountTouched) {
                  const parsed = parseHoursInput(next);
                  setAmountText(
                    parsed && parsed > 0
                      ? String(Math.round(parsed * rate * 100) / 100)
                      : "",
                  );
                }
              }}
              placeholder="7.5"
            />
          </Field>

          <Field
            label="Amount charged"
            htmlFor="amount"
            hint={
              amountText && parsedAmount === null
                ? "Numbers only, e.g. 450 or $1,250.00."
                : liveRate
                  ? `Works out to ${money(liveRate)} an hour`
                  : settings.default_hourly_rate && !amountTouched
                    ? `Fills in from your ${money(settings.default_hourly_rate)} an hour rate — type over it any time.`
                    : "What you billed for this job."
            }
          >
            <input
              id="amount"
              name="amount"
              inputMode="decimal"
              required={settings.require_amount && binds(Number(job?.amount) > 0)}
              className="input nums"
              value={amountText}
              onChange={(e) => {
                setAmountTouched(true);
                setAmountText(e.target.value);
              }}
              placeholder="450"
            />
          </Field>
        </div>

        <Field
          label={settings.require_address ? "Job address (required)" : "Job address"}
          htmlFor="address"
          hint="Where the work happened."
        >
          <input
            id="address"
            name="address"
            required={settings.require_address && binds(Boolean(job?.address))}
            className="input"
            defaultValue={job?.address ?? ""}
            placeholder="112 Elm St, Springfield"
          />
        </Field>

        <Field
          label={
            settings.require_description ? "What you did (required)" : "What you did"
          }
          htmlFor="description"
          hint="Enough detail that it still makes sense in six months."
        >
          <textarea
            id="description"
            name="description"
            rows={4}
            required={
              settings.require_description && binds(Boolean(job?.description))
            }
            className="input resize-y"
            defaultValue={job?.description ?? ""}
            placeholder="Replaced the kitchen sink trap, cleared the main line, hauled off the old fixtures."
          />
        </Field>

        <div
          className="rounded-lg p-4"
          style={{
            backgroundColor: paid
              ? "rgb(var(--ok-soft))"
              : "rgb(var(--danger-soft))",
          }}
        >
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name="paid"
              checked={paid}
              onChange={(e) => setPaid(e.target.checked)}
              className="h-5 w-5 rounded"
            />
            <span
              className="text-sm font-semibold"
              style={{
                color: paid ? "rgb(var(--ok))" : "rgb(var(--danger))",
              }}
            >
              {paid ? "Paid in full" : "Not paid yet — keep this one chased"}
            </span>
          </label>

          {paid && (
            <div className="mt-3 max-w-[220px]">
              <Field label="Date paid" htmlFor="paid_date">
                <input
                  id="paid_date"
                  name="paid_date"
                  type="date"
                  className="input"
                  defaultValue={job?.paid_date ?? todayISO()}
                />
              </Field>
            </div>
          )}
        </div>

        {state.error && <ErrorNote>{state.error}</ErrorNote>}

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton>{isEdit ? "Save changes" : "Save job"}</SubmitButton>
          {!isEdit && (
            <SubmitButton
              className="btn"
              name="another"
              value="true"
              pendingLabel="Saving…"
            >
              Save & log another
            </SubmitButton>
          )}
          <Link href={isEdit ? "/jobs" : "/"} className="btn">
            Cancel
          </Link>
        </div>
      </form>

      {isEdit && (
        <form action={deleteJob} className="flex justify-end">
          <input type="hidden" name="id" value={job!.id} />
          <ConfirmSubmit
            message="Delete this job for good? This cannot be undone."
            pendingLabel="Deleting…"
          >
            Delete job
          </ConfirmSubmit>
        </form>
      )}
    </div>
  );
}

function stripTrailingZeros(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return String(Math.round(n * 100) / 100);
}
