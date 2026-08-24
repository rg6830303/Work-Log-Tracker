"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { deleteCustomer, saveCustomer } from "@/app/actions/customers";
import { IDLE } from "@/lib/action-state";
import type { Customer } from "@/lib/types";

const AUTO_DELETE_OPTIONS = [
  { value: "", label: "Follow my account setting" },
  { value: "never", label: "Never archive this one" },
  { value: "week", label: "Archive after a quiet week" },
  { value: "month", label: "Archive after a quiet month" },
  { value: "year", label: "Archive after a quiet year" },
];

export function CustomerForm({
  customer,
  jobCount = 0,
}: {
  customer?: Customer;
  jobCount?: number;
}) {
  const [state, formAction] = useFormState(saveCustomer, IDLE);

  return (
    <div className="space-y-4">
      <form action={formAction} className="card space-y-5 p-5">
        {customer && <input type="hidden" name="id" value={customer.id} />}

        <Field label="Name" htmlFor="name">
          <input
            id="name"
            name="name"
            required
            className="input"
            defaultValue={customer?.name ?? ""}
            placeholder="Dave Miller"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone">
            <input
              id="phone"
              name="phone"
              type="tel"
              className="input"
              defaultValue={customer?.phone ?? ""}
              placeholder="(555) 010-2233"
            />
          </Field>

          <Field label="Email" htmlFor="email">
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              defaultValue={customer?.email ?? ""}
              placeholder="dave@example.com"
            />
          </Field>
        </div>

        <Field
          label="Notes"
          htmlFor="notes"
          hint="Gate codes, dog in the yard, pays by cheque — whatever you need to remember."
        >
          <textarea
            id="notes"
            name="notes"
            rows={3}
            className="input resize-y"
            defaultValue={customer?.notes ?? ""}
          />
        </Field>

        <div
          className="space-y-4 rounded-lg p-4"
          style={{ backgroundColor: "rgb(var(--surface-2))" }}
        >
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="pinned"
              defaultChecked={customer?.pinned ?? false}
              className="mt-0.5 h-5 w-5 shrink-0 rounded"
            />
            <span>
              <span className="block text-sm font-semibold">
                Pin this customer
              </span>
              <span className="muted block text-xs">
                Pinned customers stay at the top of the list and are never
                archived by auto-delete, however long they go quiet.
              </span>
            </span>
          </label>

          <Field
            label="Auto-delete for this customer"
            htmlFor="auto_delete"
            hint="Overrides the account-wide setting for this one person."
          >
            <select
              id="auto_delete"
              name="auto_delete"
              className="input"
              defaultValue={customer?.auto_delete ?? ""}
            >
              {AUTO_DELETE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {state.error && <ErrorNote>{state.error}</ErrorNote>}

        <div className="flex flex-wrap gap-2">
          <SubmitButton>
            {customer ? "Save changes" : "Add customer"}
          </SubmitButton>
          <Link href="/customers" className="btn">
            Cancel
          </Link>
        </div>
      </form>

      {customer && (
        <form action={deleteCustomer} className="flex justify-end">
          <input type="hidden" name="id" value={customer.id} />
          <ConfirmSubmit
            pendingLabel="Deleting…"
            message={
              jobCount > 0
                ? `Deleting ${customer.name} also deletes their ${jobCount} logged job(s) — including paid ones you may need at tax time — and those totals will drop out of your reports. Archiving instead keeps all of it. Delete anyway?`
                : `Delete ${customer.name}?`
            }
          >
            Delete customer
          </ConfirmSubmit>
        </form>
      )}
    </div>
  );
}
