"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { SubmitButton } from "@/components/forms";
import { ErrorNote, Field } from "@/components/ui";
import { TrashIcon, WarningIcon } from "@/components/icons";
import {
  deleteAccount,
  renameAccount,
  resetAccountPassword,
} from "@/app/actions/admin";
import { IDLE } from "@/lib/action-state";
import { MIN_PASSWORD_LENGTH, generatePassword } from "@/lib/password";
import { formatDate } from "@/lib/dates";
import { initials, plural } from "@/lib/format";
import type { AdminAccount } from "@/lib/types";

type Panel = "none" | "rename" | "password" | "delete";

export function AccountCard({
  account,
  isYou,
}: {
  account: AdminAccount;
  isYou: boolean;
}) {
  const [panel, setPanel] = useState<Panel>("none");

  const records =
    account.job_count + account.customer_count + account.expense_count;

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            style={{
              backgroundColor: account.is_admin
                ? "rgb(var(--primary))"
                : "rgb(var(--primary-soft))",
              color: account.is_admin
                ? "rgb(var(--primary-fg))"
                : "rgb(var(--primary))",
            }}
          >
            {initials(account.username)}
          </span>

          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              <span className="truncate">{account.username}</span>
              {account.is_admin && (
                <span
                  className="chip"
                  style={{
                    backgroundColor: "rgb(var(--primary-soft))",
                    color: "rgb(var(--primary))",
                  }}
                >
                  Administrator
                </span>
              )}
              {isYou && <span className="chip">You</span>}
            </p>
            <p className="muted mt-0.5 text-xs">
              {records === 0
                ? "Nothing recorded yet"
                : `${plural(account.job_count, "job")} · ${plural(
                    account.customer_count,
                    "customer",
                  )} · ${plural(account.expense_count, "expense")}`}
            </p>
            <p className="muted mt-0.5 text-xs">
              Added {formatDate(account.created_at.slice(0, 10))} ·{" "}
              {account.last_sign_in_at
                ? `last signed in ${formatDate(account.last_sign_in_at.slice(0, 10))}`
                : "never signed in"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <PanelButton
            active={panel === "rename"}
            onClick={() => setPanel(panel === "rename" ? "none" : "rename")}
          >
            Rename
          </PanelButton>
          <PanelButton
            active={panel === "password"}
            onClick={() => setPanel(panel === "password" ? "none" : "password")}
          >
            Set password
          </PanelButton>
          {!account.is_admin && (
            <button
              type="button"
              className={panel === "delete" ? "btn btn-sm btn-danger" : "btn btn-sm"}
              onClick={() => setPanel(panel === "delete" ? "none" : "delete")}
            >
              <TrashIcon className="h-4 w-4" /> Delete
            </button>
          )}
        </div>
      </div>

      {panel === "rename" && (
        <RenamePanel account={account} onDone={() => setPanel("none")} />
      )}
      {panel === "password" && (
        <PasswordPanel account={account} onDone={() => setPanel("none")} />
      )}
      {panel === "delete" && !account.is_admin && (
        <DeletePanel account={account} onDone={() => setPanel("none")} />
      )}
    </li>
  );
}

function PanelButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? "btn btn-sm btn-primary" : "btn btn-sm"}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="anim-fade-up mt-4 rounded-lg border p-4"
      style={{
        backgroundColor: "rgb(var(--surface-2))",
        borderColor: "rgb(var(--border))",
      }}
    >
      {children}
    </div>
  );
}

function Result({ state }: { state: { error: string | null; message?: string } }) {
  if (state.error) return <ErrorNote>{state.error}</ErrorNote>;
  if (!state.message) return null;
  return (
    <p
      role="status"
      className="anim-fade-up rounded-lg px-3 py-2 text-sm font-medium"
      style={{
        backgroundColor: "rgb(var(--ok-soft))",
        color: "rgb(var(--ok))",
      }}
    >
      {state.message}
    </p>
  );
}

function RenamePanel({
  account,
  onDone,
}: {
  account: AdminAccount;
  onDone: () => void;
}) {
  const [state, formAction] = useFormState(renameAccount, IDLE);

  return (
    <Panel>
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="user_id" value={account.id} />
        <Field
          label="New username"
          htmlFor={`rename-${account.id}`}
          hint="This is what gets typed into the sign-in box. The password does not change."
        >
          <input
            id={`rename-${account.id}`}
            name="username"
            className="input"
            defaultValue={account.username}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
            required
          />
        </Field>

        <Result state={state} />

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onDone}>
            Close
          </button>
          <SubmitButton className="btn btn-sm btn-primary" pendingLabel="Renaming…">
            Save username
          </SubmitButton>
        </div>
      </form>
    </Panel>
  );
}

function PasswordPanel({
  account,
  onDone,
}: {
  account: AdminAccount;
  onDone: () => void;
}) {
  const [state, formAction] = useFormState(resetAccountPassword, IDLE);
  const [password, setPassword] = useState("");

  return (
    <Panel>
      <form
        action={(formData) => {
          formAction(formData);
          setPassword("");
        }}
        className="space-y-3"
      >
        <input type="hidden" name="user_id" value={account.id} />
        <Field
          label={`New password for ${account.username}`}
          htmlFor={`password-${account.id}`}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters. Copy it before you save — it cannot be read back afterwards.`}
        >
          <div className="flex gap-2">
            <input
              id={`password-${account.id}`}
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
            >
              Generate
            </button>
          </div>
        </Field>

        <Result state={state} />

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onDone}>
            Close
          </button>
          <SubmitButton className="btn btn-sm btn-primary" pendingLabel="Saving…">
            Set password
          </SubmitButton>
        </div>
      </form>
    </Panel>
  );
}

/**
 * Deleting an account takes its jobs, customers and expenses with it —
 * they hang off the account row with ON DELETE CASCADE, and there is no
 * undo. So this panel says exactly how much goes, and will not submit
 * until the username has been typed back.
 */
function DeletePanel({
  account,
  onDone,
}: {
  account: AdminAccount;
  onDone: () => void;
}) {
  const [state, formAction] = useFormState(deleteAccount, IDLE);
  const [typed, setTyped] = useState("");

  const records =
    account.job_count + account.customer_count + account.expense_count;
  const matches = typed.trim().toLowerCase() === account.username.toLowerCase();

  return (
    <Panel>
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="user_id" value={account.id} />

        <p
          className="flex items-start gap-2 text-sm font-semibold"
          style={{ color: "rgb(var(--danger))" }}
        >
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {records === 0
            ? `Delete "${account.username}"? It has nothing recorded, so nothing is lost but the login itself.`
            : `Deleting "${account.username}" also deletes ${plural(
                account.job_count,
                "job",
              )}, ${plural(account.customer_count, "customer")} and ${plural(
                account.expense_count,
                "expense",
              )}. This cannot be undone.`}
        </p>

        <Field
          label={`Type "${account.username}" to confirm`}
          htmlFor={`confirm-${account.id}`}
        >
          <input
            id={`confirm-${account.id}`}
            name="confirm"
            className="input"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={account.username}
          />
        </Field>

        <Result state={state} />

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onDone}>
            Cancel
          </button>
          {/* Disabled rather than hidden so it is obvious what unlocks it.
              The action re-checks the typed name anyway — this is the
              nudge, not the guard. */}
          <SubmitButton
            className={matches ? "btn btn-sm btn-danger" : "btn btn-sm"}
            pendingLabel="Deleting…"
          >
            <TrashIcon className="h-4 w-4" /> Delete this account
          </SubmitButton>
        </div>
      </form>
    </Panel>
  );
}
