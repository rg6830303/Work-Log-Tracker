"use client";

import { useRef, useState } from "react";
import { SubmitButton } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { ErrorNote, Field } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import { createAccount } from "@/lib/mutations";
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
  const [password, setPassword] = useState("");
  const usernameRef = useRef<HTMLInputElement>(null);

  return (
    <ActionForm
      action={(formData) => createAccount(IDLE, formData)}
      onDone={() => {
        // Cleared only once the account really exists, so a rejected
        // attempt keeps what was typed. The next account must not be
        // created with the last one's password still in the box.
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


      <div className="mt-4 flex justify-end">
        <SubmitButton pendingLabel="Creating…">
          <PlusIcon className="h-4 w-4" /> Create account
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
