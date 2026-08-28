"use client";

/**
 * Everything that writes.
 *
 * These were Server Actions. With no server they are ordinary async
 * functions the browser calls, but the signatures are unchanged —
 * (previousState, FormData) for the ones a form submits, (FormData) for
 * the one-click ones — so the forms that call them did not have to be
 * rethought, only rewired.
 *
 * Two things behave differently and both are handled by `useAction`:
 * nothing can call `revalidatePath`, so a caller refetches instead; and
 * nothing can `redirect()`, so an action returns `redirectTo` and lets the
 * component navigate.
 *
 * Validation still happens here for the sake of a decent message, but it
 * is not what makes any of this safe. Row-level security decides which
 * rows a request may touch, and the account functions re-check the caller
 * inside the database. Both hold whatever this file does.
 */

import { supabase as client } from "@/lib/supabase/browser";
import { isValidISO, todayISO } from "@/lib/dates";
import { parseHoursInput, parseMoneyInput, round2, textOrNull } from "@/lib/parse";
import { categoryDef, isExpenseCategory, mileageAmount } from "@/lib/tax";
import { isValidUsername } from "@/lib/username";
import { getAccounts, getSettings, isAdmin, MEDIA_BUCKET } from "@/lib/queries";
import type { ActionState } from "@/lib/action-state";
import type {
  ExpenseCategory,
  RetentionPeriod,
  Settings,
} from "@/lib/types";

async function currentUserId(): Promise<string | null> {
  const {
    data: { user },
  } = await client().auth.getUser();
  return user?.id ?? null;
}

const EXPIRED = "Your session expired. Sign in again.";

/* =====================================================================
 * Jobs
 * ===================================================================== */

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
  // missing before, so switching one on cannot strand old jobs.
  const missing = (now: boolean, wasSet: boolean) => now && (!existing || wasSet);

  if (settings.require_address && missing(!address, Boolean(existing?.address))) {
    return "Add the job address — you have set that as required in Settings.";
  }
  if (
    settings.require_description &&
    missing(!description, Boolean(existing?.description))
  ) {
    return "Say what you did — you have set that as required in Settings.";
  }
  if (settings.require_hours && missing(hours <= 0, Number(existing?.hours) > 0)) {
    return "Enter the hours worked — you have set that as required in Settings.";
  }
  if (settings.require_amount && missing(amount <= 0, Number(existing?.amount) > 0)) {
    return "Enter the amount charged — you have set that as required in Settings.";
  }

  const customerId = await resolveCustomerId(formData, userId);
  if (typeof customerId !== "string") {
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

/** Escapes LIKE wildcards so an exact name match stays exact. */
function likeLiteral(value: string): string {
  return value.replace(/[%_]/g, (ch) => `\\${ch}`);
}

async function resolveCustomerId(
  formData: FormData,
  userId: string,
): Promise<string | { error: string }> {
  const supabase = client();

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
    .is("deleted_at", null)
    .ilike("name", likeLiteral(name))
    .maybeSingle();
  if (match?.id) return match.id;

  const { data: created, error } = await supabase
    .from("customers")
    .insert({ user_id: userId, name })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      const { data: raced } = await supabase
        .from("customers")
        .select("id")
        .is("deleted_at", null)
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

export async function createJob(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

  const settings = await getSettings();
  const fields = await readJobFields(formData, userId, settings);
  if (typeof fields === "string") return { error: fields };

  const { error } = await client().from("jobs").insert({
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

  return {
    error: null,
    redirectTo: formData.get("another") === "true" ? "/jobs/new/?saved=1" : "/jobs/",
  };
}

export async function updateJob(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing job id." };

  const supabase = client();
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
  return { error: null, redirectTo: "/jobs/" };
}

export async function deleteJob(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing job id." };
  const { error } = await client().from("jobs").delete().eq("id", id);
  if (error) return { error: `Could not delete the job: ${error.message}` };
  return { error: null, redirectTo: "/jobs/" };
}

export async function setJobPaid(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing job id." };

  const paid = formData.get("paid") === "true";
  const { error } = await client()
    .from("jobs")
    .update({ paid, paid_date: paid ? todayISO() : null })
    .eq("id", id);

  if (error) return { error: `Could not update the job: ${error.message}` };
  return { error: null };
}

export async function settleCustomer(formData: FormData): Promise<ActionState> {
  const customerId = textOrNull(formData.get("customer_id"));
  if (!customerId) return { error: "Missing customer id." };

  const { error } = await client()
    .from("jobs")
    .update({ paid: true, paid_date: todayISO() })
    .eq("customer_id", customerId)
    .eq("paid", false);

  if (error) return { error: `Could not settle up: ${error.message}` };
  return { error: null };
}

/* =====================================================================
 * Customers
 * ===================================================================== */

const RETENTIONS: RetentionPeriod[] = ["never", "week", "month", "year"];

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
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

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

  const supabase = client();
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

  return { error: null, redirectTo: "/customers/" };
}

export async function toggleCustomerPin(
  formData: FormData,
): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing customer id." };

  const pinned = formData.get("pinned") === "true";
  const { error } = await client()
    .from("customers")
    .update({ pinned })
    .eq("id", id);

  if (error) return { error: `Could not update: ${error.message}` };
  return { error: null };
}

export async function archiveCustomer(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing customer id." };

  const { error } = await client()
    .from("customers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { error: `Could not archive: ${error.message}` };
  return {
    error: null,
    redirectTo:
      formData.get("redirect") === "customers" ? "/customers/" : undefined,
  };
}

export async function restoreCustomer(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing customer id." };

  const { error } = await client()
    .from("customers")
    .update({ deleted_at: null })
    .eq("id", id);

  if (error?.code === "23505") {
    return {
      error:
        "Could not restore — you already have an active customer with that name. Rename one of them first.",
    };
  }
  if (error) return { error: `Could not restore: ${error.message}` };
  return { error: null };
}

export async function purgeCustomer(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing customer id." };

  const supabase = client();
  const { count } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", id);

  if ((count ?? 0) > 0) {
    return {
      error:
        "Kept. Deleting this customer for good would also delete every job logged against them, including paid ones you need at tax time. They stay archived instead.",
    };
  }

  const { error } = await supabase.from("customers").delete().eq("id", id);
  if (error) return { error: `Could not delete: ${error.message}` };
  return { error: null };
}

export async function deleteCustomer(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing customer id." };

  const { error } = await client().from("customers").delete().eq("id", id);
  if (error) return { error: `Could not delete: ${error.message}` };
  return { error: null, redirectTo: "/customers/" };
}

/* =====================================================================
 * Expenses
 * ===================================================================== */

type ExpenseFields = {
  expenseDate: string;
  category: ExpenseCategory;
  amount: number;
  miles: number | null;
  vendor: string | null;
  notes: string | null;
  jobId: string | null;
  customerId: string | null;
  billable: boolean;
  reimbursed: boolean;
  deductiblePct: number;
};

async function readExpenseFields(
  formData: FormData,
): Promise<ExpenseFields | string> {
  const expenseDate = String(formData.get("expense_date") ?? "").trim();
  if (!isValidISO(expenseDate)) return "Pick a valid date for this expense.";

  const rawCategory = String(formData.get("category") ?? "").trim();
  if (!isExpenseCategory(rawCategory)) return "Pick a category for this expense.";
  const category = rawCategory;

  let amount: number;
  let miles: number | null = null;

  if (category === "mileage") {
    const rawMiles = String(formData.get("miles") ?? "").trim();
    const parsed = Number(rawMiles.replace(/,/g, ""));
    if (!rawMiles || !Number.isFinite(parsed)) {
      return "Enter how many miles you drove, like 42.";
    }
    if (parsed < 0) return "Miles cannot be negative.";
    if (parsed > 100_000) return "That is more miles than a truck does in a year.";

    miles = round2(parsed);
    const settings = await getSettings();
    amount = mileageAmount(miles, settings.mileage_rate);
  } else {
    const parsed = parseMoneyInput(String(formData.get("amount") ?? ""));
    if (parsed === null) return "Amount must be a number like 62 or $1,240.50.";
    if (parsed < 0) return "Amount cannot be negative.";
    amount = parsed;
  }

  const rawPct = String(formData.get("deductible_pct") ?? "").trim();
  const pct =
    rawPct === "" ? categoryDef(category).deductiblePercent : Number(rawPct);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return "Business use must be a number between 0 and 100.";
  }

  return {
    expenseDate,
    category,
    amount,
    miles,
    vendor: textOrNull(formData.get("vendor")),
    notes: textOrNull(formData.get("notes")),
    jobId: textOrNull(formData.get("job_id")),
    customerId: textOrNull(formData.get("customer_id")),
    billable: formData.get("billable") === "on",
    reimbursed: formData.get("reimbursed") === "on",
    deductiblePct: round2(pct),
  };
}

export async function createExpense(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

  const fields = await readExpenseFields(formData);
  if (typeof fields === "string") return { error: fields };

  const { error } = await client().from("expenses").insert({
    user_id: userId,
    job_id: fields.jobId,
    customer_id: fields.customerId,
    expense_date: fields.expenseDate,
    category: fields.category,
    amount: fields.amount,
    miles: fields.miles,
    vendor: fields.vendor,
    notes: fields.notes,
    billable: fields.billable,
    reimbursed: fields.reimbursed,
    deductible_pct: fields.deductiblePct,
  });

  if (error) return { error: `Could not save the expense: ${error.message}` };

  return {
    error: null,
    redirectTo:
      formData.get("another") === "true" ? "/expenses/new/?saved=1" : "/expenses/",
  };
}

export async function updateExpense(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing expense id." };

  const fields = await readExpenseFields(formData);
  if (typeof fields === "string") return { error: fields };

  const { error } = await client()
    .from("expenses")
    .update({
      job_id: fields.jobId,
      customer_id: fields.customerId,
      expense_date: fields.expenseDate,
      category: fields.category,
      amount: fields.amount,
      miles: fields.miles,
      vendor: fields.vendor,
      notes: fields.notes,
      billable: fields.billable,
      reimbursed: fields.reimbursed,
      deductible_pct: fields.deductiblePct,
    })
    .eq("id", id);

  if (error) return { error: `Could not update the expense: ${error.message}` };
  return { error: null, redirectTo: "/expenses/" };
}

export async function deleteExpense(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing expense id." };
  const { error } = await client().from("expenses").delete().eq("id", id);
  if (error) return { error: `Could not delete: ${error.message}` };
  return { error: null, redirectTo: "/expenses/" };
}

export async function setExpenseReimbursed(
  formData: FormData,
): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing expense id." };

  const reimbursed = formData.get("reimbursed") === "true";
  const { error } = await client()
    .from("expenses")
    .update({ reimbursed })
    .eq("id", id);

  if (error) return { error: `Could not update: ${error.message}` };
  return { error: null };
}

/* =====================================================================
 * Settings
 * ===================================================================== */

function readRetention(raw: FormDataEntryValue | null): RetentionPeriod {
  const value = typeof raw === "string" ? raw : "";
  return RETENTIONS.includes(value as RetentionPeriod)
    ? (value as RetentionPeriod)
    : "never";
}

export async function saveSettings(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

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

  const { error } = await client().from("user_settings").upsert(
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

  if (error) return { error: `Could not save your settings: ${error.message}` };
  return { error: null, message: "Settings saved." };
}

export async function sweepNow(_formData: FormData): Promise<ActionState> {
  const { error } = await client().rpc("sweep_customers");
  if (error) return { error: `Could not tidy up: ${error.message}` };
  return { error: null };
}

/* =====================================================================
 * Photos
 * ===================================================================== */

export async function attachMedia(input: {
  storagePath: string;
  jobId?: string | null;
  expenseId?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  caption?: string | null;
}): Promise<ActionState> {
  const userId = await currentUserId();
  if (!userId) return { error: EXPIRED };

  const path = String(input.storagePath ?? "").trim();
  if (!path) return { error: "That upload did not complete. Try again." };
  if (!path.startsWith(`${userId}/`)) {
    return { error: "That file does not belong to this account." };
  }

  const jobId = input.jobId ?? null;
  const expenseId = input.expenseId ?? null;
  if (Boolean(jobId) === Boolean(expenseId)) {
    return { error: "A photo must belong to either a job or an expense." };
  }

  const { error } = await client().from("media").insert({
    user_id: userId,
    job_id: jobId,
    expense_id: expenseId,
    storage_path: path,
    mime_type: input.mimeType ?? null,
    size_bytes: input.sizeBytes ?? null,
    caption: input.caption ?? null,
  });

  if (error) return { error: `Could not save the photo: ${error.message}` };
  return { error: null };
}

export async function deleteMedia(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing photo id." };

  const supabase = client();
  const { data: row } = await supabase
    .from("media")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  // File first: if that fails the row survives and the photo still shows,
  // which is a state worth retrying from. The other order would leave a
  // file nothing points at.
  if (row?.storage_path) {
    await supabase.storage.from(MEDIA_BUCKET).remove([row.storage_path]);
  }

  const { error } = await supabase.from("media").delete().eq("id", id);
  if (error) return { error: `Could not delete the photo: ${error.message}` };
  return { error: null };
}

export async function captionMedia(formData: FormData): Promise<ActionState> {
  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing photo id." };

  const { error } = await client()
    .from("media")
    .update({ caption: textOrNull(formData.get("caption")) })
    .eq("id", id);

  if (error) return { error: `Could not save the caption: ${error.message}` };
  return { error: null };
}

/* =====================================================================
 * Accounts (administrator only)
 * ===================================================================== */

const NOT_ADMIN = "Only the administrator account can manage accounts.";

function explain(message: string | undefined, fallback: string): string {
  const text = (message ?? "").trim();
  if (!text) return fallback;

  if (
    /could not find the function|does not exist|schema cache/i.test(text) &&
    /admin_|is_app_admin/i.test(text)
  ) {
    return (
      "This app's database is missing the account-management functions. " +
      "Re-run supabase/schema.sql against it and try again."
    );
  }
  return text;
}

function readUserId(formData: FormData): string {
  return String(formData.get("user_id") ?? "").trim();
}

function checkUsername(username: string): string | null {
  if (!username) return "Give the new account a username.";
  if (username.includes("@")) return "Enter a username, not an email address.";
  if (!isValidUsername(username)) {
    return "A username can use letters, digits, dots, dashes and underscores.";
  }
  return null;
}

export async function createAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const bad = checkUsername(username);
  if (bad) return { error: bad };
  if (password.length < 8) {
    return { error: "The password must be at least 8 characters." };
  }

  const { error } = await client().rpc("admin_create_user", {
    p_username: username,
    p_password: password,
  });

  if (error) {
    return { error: explain(error.message, "Could not create that account.") };
  }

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

  const bad = checkUsername(username);
  if (bad) return { error: bad === "Give the new account a username." ? "Enter the new username." : bad };

  const { error } = await client().rpc("admin_set_username", {
    p_user_id: userId,
    p_username: username,
  });

  if (error) {
    return { error: explain(error.message, "Could not rename that account.") };
  }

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

  const { error } = await client().rpc("admin_set_password", {
    p_user_id: userId,
    p_password: password,
  });

  if (error) {
    return { error: explain(error.message, "Could not set that password.") };
  }

  return {
    error: null,
    message:
      "Password changed, and that account has been signed out everywhere. " +
      "Hand over the new one now — it is not stored anywhere you can read it back.",
  };
}

export async function deleteAccount(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };

  const userId = readUserId(formData);
  const confirm = String(formData.get("confirm") ?? "").trim();
  if (!userId) return { error: "Which account? Reload and try again." };

  const target = (await getAccounts()).find((account) => account.id === userId);
  if (!target) return { error: "That account no longer exists. Reload the page." };
  if (target.is_admin) {
    return { error: "The administrator account cannot be deleted." };
  }
  if (confirm.toLowerCase() !== target.username.toLowerCase()) {
    return {
      error: `Type "${target.username}" exactly to confirm you want it deleted.`,
    };
  }

  const { error } = await client().rpc("admin_delete_user", {
    p_user_id: userId,
  });

  if (error) {
    return { error: explain(error.message, "Could not delete that account.") };
  }

  const records =
    target.job_count + target.customer_count + target.expense_count;

  return {
    error: null,
    redirectTo: `/accounts/?deleted=${encodeURIComponent(target.username)}&records=${records}`,
  };
}
