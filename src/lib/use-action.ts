"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { IDLE, type ActionState } from "@/lib/action-state";

/**
 * What `useFormState` + `useFormStatus` used to do, for a build with no
 * server actions behind it.
 *
 * The form still submits a real FormData, so every function in
 * `@/lib/mutations` kept its original signature and the markup barely
 * changed — `action={formAction}` became `onSubmit={submit}`.
 *
 * Two details that are easy to get wrong:
 *  - the button that submitted has to be added to the FormData by hand,
 *    or "Save & log another" loses the flag that distinguishes it;
 *  - a redirect is a return value, not a side effect, because nothing here
 *    can call `redirect()`.
 */
export function useAction(
  run: (formData: FormData) => Promise<ActionState>,
  options: { onDone?: () => void; refresh?: () => void } = {},
) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>(IDLE);
  const [pending, setPending] = useState(false);

  const submit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const form = event.currentTarget;
      const formData = new FormData(form);

      // `new FormData(form)` drops the submitter's own name/value.
      const submitter = (event.nativeEvent as SubmitEvent)
        .submitter as HTMLButtonElement | null;
      if (submitter?.name) formData.set(submitter.name, submitter.value);

      setPending(true);
      let next: ActionState;
      try {
        next = await run(formData);
      } catch (caught) {
        next = {
          error:
            caught instanceof Error
              ? caught.message
              : "That did not work. Try again.",
        };
      }
      setPending(false);
      setState(next);

      if (next.redirectTo) {
        router.push(next.redirectTo);
        return;
      }
      if (!next.error) {
        options.refresh?.();
        options.onDone?.();
      }
    },
    [run, router, options],
  );

  const reset = useCallback(() => setState(IDLE), []);

  return { state, submit, pending, reset };
}
