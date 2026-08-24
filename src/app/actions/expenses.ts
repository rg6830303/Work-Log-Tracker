"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidISO } from "@/lib/dates";
import { parseMoneyInput, round2, textOrNull } from "@/lib/parse";
import { categoryDef, isExpenseCategory, mileageAmount } from "@/lib/tax";
import { getSettings } from "@/lib/queries";
import type { ActionState } from "@/lib/action-state";
import type { ExpenseCategory } from "@/lib/types";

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

/**
 * Reads and validates the expense form.
 *
 * Mileage is the one special case: you type miles, not dollars, and the
 * dollar figure is worked out here from your saved rate. Storing the money
 * as well as the miles means every total in the app can just add up
 * `amount` without knowing mileage exists.
 */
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
  const pct = rawPct === "" ? categoryDef(category).deductiblePercent : Number(rawPct);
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
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const fields = await readExpenseFields(formData);
  if (typeof fields === "string") return { error: fields };

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("expenses").insert({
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

  revalidateAll();
  redirect(
    formData.get("another") === "true" ? "/expenses/new?saved=1" : "/expenses",
  );
}

export async function updateExpense(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const id = textOrNull(formData.get("id"));
  if (!id) return { error: "Missing expense id." };

  const fields = await readExpenseFields(formData);
  if (typeof fields === "string") return { error: fields };

  const supabase = createSupabaseServerClient();
  const { error } = await supabase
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

  revalidateAll();
  redirect("/expenses");
}

export async function deleteExpense(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase.from("expenses").delete().eq("id", id);
  revalidateAll();
  redirect("/expenses");
}

/** Marks a billable expense as paid back by the customer, or undoes that. */
export async function setExpenseReimbursed(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const reimbursed = formData.get("reimbursed") === "true";
  const supabase = createSupabaseServerClient();
  await supabase.from("expenses").update({ reimbursed }).eq("id", id);

  revalidateAll();
}
