"use client";

import type { ReactNode } from "react";
import { useFormPending } from "@/components/ActionForm";

/**
 * Submit buttons.
 *
 * These read the pending flag from the surrounding ActionForm, which is
 * what `useFormStatus` used to give them. A `pending` prop overrides it,
 * for the few forms that drive `useAction` themselves.
 */
export function SubmitButton({
  children,
  className = "btn btn-primary",
  pendingLabel = "Saving…",
  pending,
  name,
  value,
  title,
}: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
  pending?: boolean;
  name?: string;
  value?: string;
  title?: string;
}) {
  const fromForm = useFormPending();
  const busy = pending ?? fromForm;

  return (
    <button
      type="submit"
      className={className}
      disabled={busy}
      name={name}
      value={value}
      title={title}
    >
      {busy ? pendingLabel : children}
    </button>
  );
}

/**
 * Submit button guarded by a confirm. Used for anything that destroys data
 * or touches several rows at once.
 */
export function ConfirmSubmit({
  children,
  message,
  className = "btn btn-danger",
  pendingLabel = "Working…",
  pending,
  title,
  name,
  value,
}: {
  children: ReactNode;
  message: string;
  className?: string;
  pendingLabel?: string;
  pending?: boolean;
  title?: string;
  name?: string;
  value?: string;
}) {
  const fromForm = useFormPending();
  const busy = pending ?? fromForm;

  return (
    <button
      type="submit"
      className={className}
      disabled={busy}
      title={title}
      name={name}
      value={value}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {busy ? pendingLabel : children}
    </button>
  );
}
