"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAccounts, isAdmin } from "@/lib/queries";
import { isValidUsername } from "@/lib/username";
import type { ActionState } from "@/lib/action-state";

/**
 * Account administration.
 *
 * Every action here checks isAdmin() before doing anything, and every
 * database function it calls checks again on its own. That duplication is
 * deliberate: the check here produces a decent error message, and the check
 * in the database is the one that actually holds — it is enforced against
 * the caller's session inside a SECURITY DEFINER function, so it cannot be
 * skipped by calling the endpoint directly, and it does not care whether
 * this file was reasoned about correctly.
 */

const NOT_ADMIN = "Only the administrator account can manage accounts.";

function revalidateAll() {
  revalidatePath("/", "layout");
}

/**
 * Turns a database error into something worth reading.
 *
 * The functions raise with messages written for this screen, so the
 * message is usually already the right thing to show. The fallback matters
 * for the one case it will not cover — the functions being absent because
 * the schema has not been re-applied since this feature landed.
 */
function explain(message: string | undefined, fallback: string): string {
  const text = (message ?? "").trim();
  if (!text) return fallback;

  if (
    /could not find the function|does not exist|schema cache/i.test(text) &&
    /admin_|is_app_admin/i.test(text)
  ) {
    return (
      "This deployment's database is missing the account-management " +
      "functions. Re-run supabase/schema.sql against it and try again."
    );
  }

  return text;
}

function readUserId(formData: FormData): string {
  return String(formData.get("user_id") ?? "").trim();
}

export async function createAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username) return { error: "Give the new account a username." };
  if (username.includes("@")) {
    return { error: "Enter a username, not an email address." };
  }
  if (!isValidUsername(username)) {
    return {
      error:
        "A username can use letters, digits, dots, dashes and underscores.",
    };
  }
  if (password.length < 8) {
    return { error: "The password must be at least 8 characters." };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_create_user", {
    p_username: username,
    p_password: password,
  });

  if (error) {
    return { error: explain(error.message, "Could not create that account.") };
  }

  revalidateAll();
  return {
    error: null,
    message: `Created "${username}". Hand over the password now — it is not stored anywhere you can read it back.`,
  };
}

export async function renameAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const userId = readUserId(formData);
  const username = String(formData.get("username") ?? "").trim();

  if (!userId) return { error: "Which account? Reload and try again." };
  if (!username) return { error: "Enter the new username." };
  if (username.includes("@")) {
    return { error: "Enter a username, not an email address." };
  }
  if (!isValidUsername(username)) {
    return {
      error:
        "A username can use letters, digits, dots, dashes and underscores.",
    };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_username", {
    p_user_id: userId,
    p_username: username,
  });

  if (error) {
    return { error: explain(error.message, "Could not rename that account.") };
  }

  revalidateAll();
  return {
    error: null,
    message: `Renamed to "${username}". That is the username to sign in with from now on.`,
  };
}

export async function resetAccountPassword(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const userId = readUserId(formData);
  const password = String(formData.get("password") ?? "");

  if (!userId) return { error: "Which account? Reload and try again." };
  if (password.length < 8) {
    return { error: "The password must be at least 8 characters." };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_password", {
    p_user_id: userId,
    p_password: password,
  });

  if (error) {
    return { error: explain(error.message, "Could not set that password.") };
  }

  revalidateAll();
  return {
    error: null,
    message:
      "Password changed, and that account has been signed out everywhere. " +
      "Hand over the new one now — it is not stored anywhere you can read it back.",
  };
}

/**
 * Deletes an account and, with it, everything that account ever recorded.
 *
 * The typed-confirmation check is here rather than in the database because
 * it is a interface question, not a permission one: the database's job is
 * to refuse callers who are not administrators, and this is about making
 * an administrator who *is* allowed to do this pause first.
 */
export async function deleteAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const userId = readUserId(formData);
  const confirm = String(formData.get("confirm") ?? "").trim();
  if (!userId) return { error: "Which account? Reload and try again." };

  const target = (await getAccounts()).find((account) => account.id === userId);
  if (!target) {
    return { error: "That account no longer exists. Reload the page." };
  }
  if (target.is_admin) {
    return { error: "The administrator account cannot be deleted." };
  }
  if (confirm.toLowerCase() !== target.username.toLowerCase()) {
    return {
      error: `Type "${target.username}" exactly to confirm you want it deleted.`,
    };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_delete_user", {
    p_user_id: userId,
  });

  if (error) {
    return { error: explain(error.message, "Could not delete that account.") };
  }

  revalidateAll();

  // Redirect rather than return a message. The message would be rendered
  // by the deleted account's own card, which no longer exists once the
  // list refreshes — so it would flash and vanish, leaving the row simply
  // gone with nothing said about it. The banner is on the page instead.
  const records =
    target.job_count + target.customer_count + target.expense_count;

  redirect(
    `/accounts?deleted=${encodeURIComponent(target.username)}&records=${records}`,
  );
}
