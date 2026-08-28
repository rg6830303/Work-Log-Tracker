/**
 * Shared shape for `useFormState`-driven server actions. It lives outside
 * the `"use server"` modules because those may only export async functions.
 *
 * `message` is for the forms that stay put rather than redirecting on
 * success — Settings, mainly, where you flip a switch and want to be told
 * it landed without being thrown to another screen.
 */
export type ActionState = {
  error: string | null;
  message?: string;
  /**
   * Where to go when this succeeded. Returned rather than performed:
   * nothing in a static build can call `redirect()`, so `useAction`
   * navigates on the caller's behalf.
   */
  redirectTo?: string;
};

export const IDLE: ActionState = { error: null };
