"use client";

import { useSearchParams } from "next/navigation";
import { AccountCard } from "@/components/AccountCard";
import { NewAccountForm } from "@/components/NewAccountForm";
import { PageHeader } from "@/components/ui";
import { getAccounts, isAdmin } from "@/lib/queries";
import { useSession } from "@/lib/use-session";
import { useData } from "@/lib/use-data";
import { plural } from "@/lib/format";

/**
 * The admin console: create, rename, re-password and delete sign-in
 * accounts.
 *
 * Reachable only by the administrator. The nav link is hidden for everyone
 * else, but that is cosmetic — this page calls notFound() when the caller
 * is not an administrator, and every action behind it is refused by the
 * database regardless of what this page decided. Someone who types the URL
 * gets the same 404 as a page that does not exist, which tells them
 * nothing about what they are missing.
 */
export default function AccountsPage() {
  const searchParams = useSearchParams();
  const { user } = useSession();

  const loaded = useData(async () => {
    if (!(await isAdmin())) return { allowed: false, accounts: [] };
    return { allowed: true, accounts: await getAccounts() };
  });

  const accounts = loaded.data?.accounts ?? [];
  const others = accounts.filter((account) => !account.is_admin);

  const deleted = searchParams.get("deleted")?.slice(0, 32);
  const lostRecords = Number.parseInt(searchParams.get("records") ?? "", 10);

  if (loaded.loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="skeleton h-10 w-52" />
        <div className="skeleton h-28 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    );
  }

  // Not "you are not allowed" — as far as anyone but the administrator is
  // concerned this screen is not here. The database refuses the calls
  // underneath regardless of what this decided.
  if (!loaded.data?.allowed) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="Not found"
          subtitle="There is nothing at this address."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Accounts"
        subtitle="Who can sign in to this work log, and what they can get to."
      />

      {deleted && (
        <p
          role="status"
          className="anim-fade-up mb-5 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          Deleted &quot;{deleted}&quot;.{" "}
          {Number.isFinite(lostRecords) && lostRecords > 0
            ? `Its ${plural(lostRecords, "record")} went with it.`
            : "It had nothing recorded against it."}
        </p>
      )}

      <div
        className="anim-fade-up mb-6 rounded-lg border p-4"
        style={{
          backgroundColor: "rgb(var(--surface-2))",
          borderColor: "rgb(var(--border))",
        }}
      >
        <p className="text-sm">
          Every account keeps its own separate log. Jobs, customers,
          expenses and photos are private to whoever created them — an
          account added here cannot see your work, and you cannot see
          theirs.
        </p>
        <p className="muted mt-2 text-sm">
          This screen is yours alone. Accounts you create here do not get it,
          and cannot give it to themselves.
        </p>
      </div>

      <NewAccountForm />

      <h2 className="mb-3 mt-8 text-lg font-semibold tracking-tight">
        {accounts.length === 0
          ? "Accounts"
          : `${plural(accounts.length, "account")}`}
        {others.length === 0 && accounts.length > 0 && (
          <span className="muted ml-2 text-sm font-normal">
            — just you so far
          </span>
        )}
      </h2>

      <ul className="space-y-3">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            isYou={account.id === user?.id}
          />
        ))}
      </ul>
    </div>
  );
}
