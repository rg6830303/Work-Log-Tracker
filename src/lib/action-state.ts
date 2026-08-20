/**
 * Shared shape for `useFormState`-driven server actions. It lives outside
 * the `"use server"` modules because those may only export async functions.
 */
export type ActionState = { error: string | null };

export const IDLE: ActionState = { error: null };
