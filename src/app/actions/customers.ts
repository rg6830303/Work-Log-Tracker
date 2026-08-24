"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { textOrNull } from "@/lib/parse";
import type { ActionState } from "@/lib/action-state";
import type { RetentionPeriod } from "@/lib/types";

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function requireUserId(): Promise<string | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

const RETENTIONS: RetentionPeriod[] = ["never", "week", "month", "year"];

/** "" means "follow the account default", which is stored as NULL. */
function readOverride(raw: FormDataEntryValue | null): RetentionPeriod | null {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return null;
  return RETENTIONS.includes(value as RetentionPeriod)
    ? (value as RetentionPeriod)
    : null;
}

export async function saveCustomer(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const name = textOrNull(formData.get("name"));
  if (!name) return { error: "A customer needs a name." };
  if (name.length > 120) return { error: "That name is too long." };

  const payload = {
    name,
    phone: textOrNull(formData.get("phone")),
    email: textOrNull(formData.get("email")),
    notes: textOrNull(formData.get("notes")),
    pinned: formData.get("pinned") === "on",
    auto_delete: readOverride(formData.get("auto_delete")),
  };

  const supabase = createSupabaseServerClient();
  const id = textOrNull(formData.get("id"));

  const { error } = id
    ? await supabase.from("customers").update(payload).eq("id", id)
    : await supabase.from("customers").insert({ ...payload, user_id: userId });

  if (error) {
    if (error.code === "23505") {
      return { error: `You already have a customer named "${name}".` };
    }
    return { error: `Could not save the customer: ${error.message}` };
  }

  revalidateAll();
  redirect("/customers");
}

/**
 * Pin / unpin. A pinned customer is never touched by the auto-delete
 * sweep, however long they sit idle.
 */
export async function toggleCustomerPin(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const pinned = formData.get("pinned") === "true";
  const supabase = createSupabaseServerClient();
  await supabase.from("customers").update({ pinned }).eq("id", id);

  revalidateAll();
}

/**
 * Moves a customer to the Trash.
 *
 * Nothing is destroyed: their jobs stay in the log and keep counting
 * towards every total, so your year figures and tax records are unchanged.
 * This only takes them off the active customer list.
 */
export async function archiveCustomer(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase
    .from("customers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  revalidateAll();
  if (formData.get("redirect") === "customers") redirect("/customers");
}

export async function restoreCustomer(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  const { error } = await supabase
    .from("customers")
    .update({ deleted_at: null })
    .eq("id", id);

  // A name clash can only happen if you created a new customer with the
  // same name while this one sat in the Trash. Send them somewhere they
  // can see both rather than failing silently.
  if (error?.code === "23505") {
    revalidateAll();
    redirect("/customers/trash?clash=1");
  }

  revalidateAll();
}

/**
 * Deletes a customer for good.
 *
 * Refuses when they have jobs attached. The foreign key cascades, so
 * removing such a customer would take their entire invoice history with
 * it — paid work, unpaid work, and the records behind your tax figures.
 * Those stay archived instead, which costs nothing and loses nothing.
 */
export async function purgeCustomer(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();

  const { count } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", id);

  if ((count ?? 0) > 0) {
    revalidateAll();
    redirect("/customers/trash?kept=1");
  }

  await supabase.from("customers").delete().eq("id", id);
  revalidateAll();
}

/**
 * The explicit, deliberate delete from the customer detail screen. This
 * one DOES cascade to their jobs — the form warns with the exact job count
 * before it runs.
 */
export async function deleteCustomer(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase.from("customers").delete().eq("id", id);

  revalidateAll();
  redirect("/customers");
}
