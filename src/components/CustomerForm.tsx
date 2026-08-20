"use client";

import Link from "next/link";
import { useFormState } from "react-dom";
import { ConfirmSubmit, SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { deleteCustomer, saveCustomer } from "@/app/actions/customers";
import { IDLE } from "@/lib/action-state";
import type { Customer } from "@/lib/types";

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
                ? `Deleting ${customer.name} also deletes their ${jobCount} logged job(s), including any unpaid ones. Continue?`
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
