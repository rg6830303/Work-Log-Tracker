"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseMoneyInput, round2, textOrNull } from "@/lib/parse";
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

function readRetention(raw: FormDataEntryValue | null): RetentionPeriod {
  const value = typeof raw === "string" ? raw : "";
  return RETENTIONS.includes(value as RetentionPeriod)
    ? (value as RetentionPeriod)
    : "never";
}

/**
 * Saves the whole Settings screen at once.
 *
 * Unlike the other forms this one does not redirect on success — you stay
 * where you are and get a confirmation, because the usual reason to open
 * Settings is to flip one switch and carry on.
 */
export async function saveSettings(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const rawRate = String(formData.get("default_hourly_rate") ?? "").trim();
  let defaultRate: number | null = null;
  if (rawRate) {
    const parsed = parseMoneyInput(rawRate);
    if (parsed === null) return { error: "Hourly rate must be a number like 95." };
    if (parsed < 0) return { error: "Hourly rate cannot be negative." };
    defaultRate = parsed;
  }

  const rawMileage = String(formData.get("mileage_rate") ?? "").trim();
  const mileage = rawMileage === "" ? 0.7 : Number(rawMileage);
  if (!Number.isFinite(mileage) || mileage < 0 || mileage > 10) {
    return { error: "Mileage rate must be dollars per mile, like 0.70." };
  }

  const rawGrace = String(formData.get("trash_grace_days") ?? "").trim();
  const grace = rawGrace === "" ? 30 : Number.parseInt(rawGrace, 10);
  if (!Number.isFinite(grace) || grace < 1 || grace > 365) {
    return { error: "Trash grace period must be between 1 and 365 days." };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: userId,
      require_address: formData.get("require_address") === "on",
      require_description: formData.get("require_description") === "on",
      require_hours: formData.get("require_hours") === "on",
      require_amount: formData.get("require_amount") === "on",
      customer_retention: readRetention(formData.get("customer_retention")),
      trash_grace_days: grace,
      default_hourly_rate: defaultRate,
      mileage_rate: round2(mileage * 1000) / 1000,
    },
    { onConflict: "user_id" },
  );

  if (error) {
    return { error: `Could not save your settings: ${error.message}` };
  }

  revalidateAll();
  return { error: null, message: "Settings saved." };
}

/**
 * Runs the auto-delete sweep straight away rather than waiting for the
 * daily one. The button next to the preview list on the Settings screen.
 */
export async function sweepNow(formData: FormData): Promise<void> {
  const userId = await requireUserId();
  if (!userId) return;
  void formData;

  const supabase = createSupabaseServerClient();
  await supabase.rpc("sweep_customers");
  revalidateAll();
}
