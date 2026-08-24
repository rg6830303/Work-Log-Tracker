"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidISO, todayISO } from "@/lib/dates";
import { parseHoursInput, parseMoneyInput, textOrNull } from "@/lib/parse";
import { getSettings } from "@/lib/queries";
import type { ActionState } from "@/lib/action-state";
import type { Settings } from "@/lib/types";

/** Refresh every surface that shows totals. */
function revalidateAll() {
  revalidatePath("/", "layout");
}

type JobFields = {
  customerId: string;
  jobDate: string;
  hours: number;
  amount: number;
  paid: boolean;
  paidDate: string | null;
  address: string | null;
  description: string | null;
};

/**
 * What the job already looks like, when one is being edited.
 *
 * Used to grandfather the "required field" rules: turning on "address
 * required" after logging two hundred jobs must not make those old jobs
 * un-editable. A field that was already empty may stay empty; a field that
 * had something in it cannot be cleared.
 */
type ExistingJob = {
  address: string | null;
  description: string | null;
  hours: number;
  amount: number;
} | null;

async function readJobFields(
  formData: FormData,
  userId: string,
  settings: Settings,
  existing: ExistingJob = null,
): Promise<JobFields | string> {
  const jobDate = String(formData.get("job_date") ?? "").trim();
  if (!isValidISO(jobDate)) return "Pick a valid date for the job.";

  const hours = parseHoursInput(String(formData.get("hours") ?? ""));
  if (hours === null) return "Hours must be a number like 7.5, 7:30 or 7h 30m.";
  if (hours < 0) return "Hours cannot be negative.";
  if (hours > 24 * 31) return "That is more hours than there are in a month.";

  const amount = parseMoneyInput(String(formData.get("amount") ?? ""));
  if (amount === null) return "Amount must be a number like 450 or $1,250.00.";
  if (amount < 0) return "Amount cannot be negative.";

  const address = textOrNull(formData.get("address"));
  const description = textOrNull(formData.get("description"));

  // A rule only bites when the value is missing now AND was not already
  // missing before. New jobs have no "before", so every rule applies.
  const missing = (now: boolean, wasSet: boolean) => now && (!existing || wasSet);

  if (
    settings.require_address &&
    missing(!address, Boolean(existing?.address))
  ) {
    return "Add the job address — you have set that as required in Settings.";
  }
  if (
    settings.require_description &&
    missing(!description, Boolean(existing?.description))
  ) {
    return "Say what you did — you have set that as required in Settings.";
  }
  if (
    settings.require_hours &&
    missing(hours <= 0, Number(existing?.hours) > 0)
  ) {
    return "Enter the hours worked — you have set that as required in Settings.";
  }
  if (
    settings.require_amount &&
    missing(amount <= 0, Number(existing?.amount) > 0)
  ) {
    return "Enter the amount charged — you have set that as required in Settings.";
  }

  const customerId = await resolveCustomerId(formData, userId);
  if (typeof customerId !== "string") {
    // Never let an unexpected shape here turn into a 500 — the form should
    // always come back with something the user can read and act on.
    return customerId?.error ?? "Could not work out which customer this job is for.";
  }

  const paid = formData.get("paid") === "on" || formData.get("paid") === "true";
  const rawPaidDate = String(formData.get("paid_date") ?? "").trim();
  const paidDate = paid && isValidISO(rawPaidDate) ? rawPaidDate : null;

  return {
    customerId,
    jobDate,
    hours,
    amount,
    paid,
    paidDate,
    address,
    description,
  };
}

/**
 * The job form takes a customer by name. An existing name (case-insensitive)
 * reuses that customer; a new one creates it, so logging a job never
 * requires a detour through the customer screen.
 */
async function resolveCustomerId(
  formData: FormData,
  userId: string,
): Promise<string | { error: string }> {
  const supabase = createSupabaseServerClient();

  const existingId = textOrNull(formData.get("customer_id"));
  if (existingId) {
    const { data } = await supabase
      .from("customers")
      .select("id")
      .eq("id", existingId)
      .maybeSingle();
    if (data?.id) return data.id;
  }

  const name = textOrNull(formData.get("customer_name"));
  if (!name) return { error: "Enter a customer name." };
  if (name.length > 120) return { error: "That customer name is too long." };

  const { data: match } = await supabase
    .from("customers")
    .select("id")
    .ilike("name", likeLiteral(name))
    .maybeSingle();
  if (match?.id) return match.id;

  const { data: created, error } = await supabase
    .from("customers")
    .insert({ user_id: userId, name })
    .select("id")
    .single();

  if (error) {
    // Unique violation: another request created the same customer first.
    if (error.code === "23505") {
      const { data: raced } = await supabase
        .from("customers")
        .select("id")
        .ilike("name", likeLiteral(name))
        .maybeSingle();
      if (raced?.id) return raced.id;
    }
    return { error: `Could not save the customer: ${error.message}` };
  }

  if (!created?.id) {
    return { error: "The customer was saved but no id came back. Try again." };
  }

  return created.id;
}

/** Escapes LIKE wildcards so an exact name match stays exact. */
function likeLiteral(value: string): string {
  return value.replace(/[%_]/g, (ch) => `\\${ch}`);
}

async function requireUserId(): Promise<string | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function createJob(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const settings = await getSettings();
  const fields = await readJobFields(formData, userId, settings);
  if (typeof fields === "string") return { error: fields };

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("jobs").insert({
    user_id: userId,
    customer_id: fields.customerId,
    job_date: fields.jobDate,
    hours: fields.hours,
    amount: fields.amount,
    paid: fields.paid,
    paid_date: fields.paidDate,
    address: fields.address,
    description: fields.description,
  });

  if (error) return { error: `Could not save the job: ${error.message}` };

  revalidateAll();
  redirect(formData.get("another") === "true" ? "/jobs/new?saved=1" : "/jobs");
}

export async function updateJob(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing job id." };

  const supabase = createSupabaseServerClient();

  const [settings, { data: before }] = await Promise.all([
    getSettings(),
    supabase
      .from("jobs")
      .select("address, description, hours, amount")
      .eq("id", id)
      .maybeSingle(),
  ]);

  const fields = await readJobFields(
    formData,
    userId,
    settings,
    (before as ExistingJob) ?? null,
  );
  if (typeof fields === "string") return { error: fields };

  const { error } = await supabase
    .from("jobs")
    .update({
      customer_id: fields.customerId,
      job_date: fields.jobDate,
      hours: fields.hours,
      amount: fields.amount,
      paid: fields.paid,
      paid_date: fields.paidDate,
      address: fields.address,
      description: fields.description,
    })
    .eq("id", id);

  if (error) return { error: `Could not update the job: ${error.message}` };

  revalidateAll();
  redirect("/jobs");
}

export async function deleteJob(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase.from("jobs").delete().eq("id", id);
  revalidateAll();
  redirect("/jobs");
}

/** Quick paid/unpaid toggle used throughout the list views. */
export async function setJobPaid(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const paid = formData.get("paid") === "true";
  const supabase = createSupabaseServerClient();
  await supabase
    .from("jobs")
    .update({ paid, paid_date: paid ? todayISO() : null })
    .eq("id", id);

  revalidateAll();
}

/** Settle up: marks every outstanding job for one customer as paid. */
export async function settleCustomer(formData: FormData): Promise<void> {
  const customerId = textOrNull(formData.get("customer_id"));
  if (!customerId) return;

  const supabase = createSupabaseServerClient();
  await supabase
    .from("jobs")
    .update({ paid: true, paid_date: todayISO() })
    .eq("customer_id", customerId)
    .eq("paid", false);

  revalidateAll();
}
