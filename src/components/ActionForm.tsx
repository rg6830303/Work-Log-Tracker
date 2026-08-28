"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAction } from "@/lib/use-action";
import { bumpData } from "@/lib/use-data";
import { ErrorNote } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";

/**
 * Whether the surrounding form is mid-submit.
 *
 * `useFormStatus` did this before and only works with a server action, so
 * the pending flag is carried down the tree instead. That keeps
 * SubmitButton usable exactly as it was — no prop threading through every
 * button in the app.
 */
const PendingContext = createContext(false);
export const useFormPending = () => useContext(PendingContext);

/**
 * A form wired to one of the functions in `@/lib/mutations`.
 *
 * Drop-in for what used to be `<ActionForm action={serverAction}>`: it submits
 * the same FormData to the same signature, tells every loaded screen to
 * refetch when the write lands, and shows anything that came back wrong
 * where the form is rather than swallowing it.
 */
export function ActionForm({
  action,
  children,
  className,
  style,
  onDone,
  quiet = false,
}: {
  action: (formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onDone?: () => void;
  /** Suppress the inline error — for forms that report it themselves. */
  quiet?: boolean;
}) {
  const { state, submit, pending } = useAction(action, {
    refresh: bumpData,
    onDone,
  });

  return (
    <form onSubmit={submit} className={className} style={style}>
      <PendingContext.Provider value={pending}>
        {children}
      </PendingContext.Provider>
      {!quiet && state.error && (
        <div className="mt-2">
          <ErrorNote>{state.error}</ErrorNote>
        </div>
      )}
      {!quiet && state.message && !state.error && (
        <p
          role="status"
          className="anim-fade-up mt-2 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
