"use client";

import { useRef, useState } from "react";
import { useFormState } from "react-dom";
import { SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { createAccount } from "@/app/actions/admin";
import { IDLE } from "@/lib/action-state";
import { MIN_PASSWORD_LENGTH, generatePassword } from "@/lib/password";

/**
 * Creates a sign-in account.
 *
 * The password is shown in plain text rather than dotted out, because the
 * only thing you can do with it is give it to someone: there is no email
 * behind these accounts and so no reset link. Once this form is submitted
 * the password is a bcrypt hash and nobody — this account included — can
 * read it back. Saying so on the screen is the difference between that
 * being a security property and it being a support call.
 */
export function NewAccountForm() {
  const [state, formAction] = useFormState(createAccount, IDLE);
  const [password, setPassword] = useState("");
  const usernameRef = useRef<HTMLInputElement>(null);

  return (
    <form
      action={(formData) => {
        formAction(formData);
        // Clearing here rather than on the response keeps the next account
        // from being created with the last one's password still sitting in
        // the box, which is the mistake this form most invites.
        setPassword("");
        if (usernameRef.current) usernameRef.current.value = "";
      }}
      className="card p-5"
    >
      <h2 className="text-lg font-semibold tracking-tight">Add an account</h2>
      <p className="muted mt-1 text-sm">
        A new account starts empty. It sees none of your jobs, customers or
        expenses, and none of yours can see its.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label="Username"
          htmlFor="new-username"
          hint="Letters, digits, dots, dashes and underscores."
        >
          <input
            ref={usernameRef}
            id="new-username"
            name="username"
            className="input"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
            placeholder="e.g. dave"
            required
          />
        </Field>

        <Field
          label="Password"
          htmlFor="new-password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters. Shown in full so you can pass it on — it cannot be read back later.`}
        >
          <div className="flex gap-2">
            <input
              id="new-password"
              name="password"
              className="input font-mono"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
            <button
              type="button"
              className="btn shrink-0"
              onClick={() => setPassword(generatePassword())}
              title="Generate a strong password"
            >
              Generate
            </button>
          </div>
        </Field>
      </div>

      {state.error && (
        <div className="mt-4">
          <ErrorNote>{state.error}</ErrorNote>
        </div>
      )}
      {state.message && !state.error && (
        <p
          role="status"
          className="anim-fade-up mt-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          {state.message}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <SubmitButton pendingLabel="Creating…">
          <PlusIcon className="h-4 w-4" /> Create account
        </SubmitButton>
      </div>
    </form>
  );
}
