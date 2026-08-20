"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

export function SubmitButton({
  children,
  className = "btn btn-primary",
  pendingLabel = "Saving…",
  name,
  value,
  title,
}: {
  children: ReactNode;
  className?: string;
  pendingLabel?: string;
  name?: string;
  value?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      name={name}
      value={value}
      title={title}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

/**
 * Submit button guarded by a browser confirm. Used for anything that
 * destroys data or touches several rows at once.
 */
export function ConfirmSubmit({
  children,
  message,
  className = "btn btn-danger",
  pendingLabel = "Working…",
  title,
}: {
  children: ReactNode;
  message: string;
  className?: string;
  pendingLabel?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      title={title}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
