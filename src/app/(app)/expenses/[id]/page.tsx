import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExpenseForm } from "@/components/ExpenseForm";
import { PhotoStrip } from "@/components/PhotoStrip";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PageHeader, SectionTitle } from "@/components/ui";
import {
  getCustomers,
  getExpense,
  getExpenseMedia,
  getJobsInRange,
  getSettings,
} from "@/lib/queries";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";
import { formatDateWithWeekday } from "@/lib/dates";
import { categoryDef } from "@/lib/tax";

export const metadata: Metadata = { title: "Edit expense" };
export const dynamic = "force-dynamic";

export default async function EditExpensePage({
  params,
}: {
  params: { id: string };
}) {
  const [expense, customers, jobs, settings] = await Promise.all([
    getExpense(params.id),
    getCustomers(),
    getJobsInRange(),
    getSettings(),
  ]);
  if (!expense) notFound();

  const media = await getExpenseMedia(expense.id);
  const info = categoryDef(expense.category);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Edit expense"
        subtitle={`${info.label} · ${formatDateWithWeekday(expense.expense_date)}`}
      />

      <ExpenseForm
        customers={customers}
        jobs={jobs.slice(0, 200)}
        expense={expense}
        mileageRate={settings.mileage_rate}
      />

      <section className="mt-8">
        <SectionTitle>Receipt photos</SectionTitle>
        <div className="space-y-4">
          <PhotoUploader
            supabaseUrl={SUPABASE_URL}
            supabaseAnonKey={SUPABASE_ANON_KEY}
            expenseId={expense.id}
            label="Add a receipt photo"
          />
          <PhotoStrip media={media} />
        </div>
      </section>
    </div>
  );
}
