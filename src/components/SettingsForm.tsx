"use client";

import { useFormState } from "react-dom";
import { SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { saveSettings } from "@/app/actions/settings";
import { IDLE } from "@/lib/action-state";
import type { RetentionPeriod, Settings } from "@/lib/types";

const RETENTION_OPTIONS: { value: RetentionPeriod; label: string }[] = [
  { value: "never", label: "Never — keep everyone" },
  { value: "week", label: "After a week of no activity" },
  { value: "month", label: "After a month of no activity" },
  { value: "year", label: "After a year of no activity" },
];

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, formAction] = useFormState(saveSettings, IDLE);

  return (
    <form action={formAction} className="space-y-6">
      {/* ---------------------------------------------------------------- */}
      <section className="card p-5">
        <h2 className="text-lg font-semibold tracking-tight">
          What a job must have
        </h2>
        <p className="muted mt-1 text-sm">
          Nothing here is on to start with, so the form stays as quick as it
          is now. Turn something on and the app will not let you save a job
          without it. Jobs you have already logged are left alone.
        </p>

        <div className="mt-4 space-y-3">
          <Toggle
            name="require_address"
            defaultChecked={settings.require_address}
            label="Always need an address"
            hint="Useful if you ever have to go back to a job."
          />
          <Toggle
            name="require_description"
            defaultChecked={settings.require_description}
            label="Always need a description"
            hint="What you actually did."
          />
          <Toggle
            name="require_hours"
            defaultChecked={settings.require_hours}
            label="Always need hours"
            hint="Keeps your hourly rate figures honest."
          />
          <Toggle
            name="require_amount"
            defaultChecked={settings.require_amount}
            label="Always need an amount"
            hint="Stops a job being logged at zero by accident."
          />
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      <section className="card p-5">
        <h2 className="text-lg font-semibold tracking-tight">
          Tidying up old customers
        </h2>
        <p className="muted mt-1 text-sm">
          Customers who go quiet can be moved to the Trash on their own. This
          is off unless you turn it on.
        </p>

        <div
          className="mt-3 rounded-lg p-3 text-sm"
          style={{ backgroundColor: "rgb(var(--ok-soft))", color: "rgb(var(--ok))" }}
        >
          <strong>Your job history is never touched.</strong> Archiving takes a
          customer off the list — their jobs stay in the log and still count
          towards every total and every year-end figure. Anyone who owes you
          money is skipped no matter how old the debt, and pinned customers are
          always skipped.
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="Archive quiet customers"
            htmlFor="customer_retention"
            hint="Counts from their last job or last edit."
          >
            <select
              id="customer_retention"
              name="customer_retention"
              className="input"
              defaultValue={settings.customer_retention}
            >
              {RETENTION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Keep in the Trash for"
            htmlFor="trash_grace_days"
            hint="Days before an archived customer can be deleted for good."
          >
            <input
              id="trash_grace_days"
              name="trash_grace_days"
              inputMode="numeric"
              className="input nums"
              defaultValue={String(settings.trash_grace_days)}
            />
          </Field>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      <section className="card p-5">
        <h2 className="text-lg font-semibold tracking-tight">
          Rates
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="Your usual hourly rate"
            htmlFor="default_hourly_rate"
            hint="Optional. Fills in the amount from the hours you type."
          >
            <input
              id="default_hourly_rate"
              name="default_hourly_rate"
              inputMode="decimal"
              className="input nums"
              defaultValue={
                settings.default_hourly_rate === null
                  ? ""
                  : String(settings.default_hourly_rate)
              }
              placeholder="95"
            />
          </Field>

          <Field
            label="Mileage rate"
            htmlFor="mileage_rate"
            hint="Dollars per mile. The 2025 IRS standard rate is 0.70."
          >
            <input
              id="mileage_rate"
              name="mileage_rate"
              inputMode="decimal"
              className="input nums"
              defaultValue={String(settings.mileage_rate)}
              placeholder="0.70"
            />
          </Field>
        </div>
      </section>

      {state.error && <ErrorNote>{state.error}</ErrorNote>}
      {state.message && !state.error && (
        <p
          role="status"
          className="rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          {state.message}
        </p>
      )}

      <div className="flex justify-end">
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </form>
  );
}

function Toggle({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-0.5 h-5 w-5 shrink-0 rounded"
      />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="muted block text-xs">{hint}</span>
      </span>
    </label>
  );
}
