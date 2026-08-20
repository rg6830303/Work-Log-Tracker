"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { textOrNull } from "@/lib/parse";
import type { ActionState } from "@/lib/action-state";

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
 * Deleting a customer removes their jobs too (the foreign key cascades), so
 * the UI confirms the job count before this runs.
 */
export async function deleteCustomer(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase.from("customers").delete().eq("id", id);

  revalidateAll();
  redirect("/customers");
}
