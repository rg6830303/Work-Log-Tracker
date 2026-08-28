"use client";

import { useSearchParams } from "next/navigation";
import { useData } from "@/lib/use-data";
import { notFound } from "next/navigation";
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
import { formatDateWithWeekday } from "@/lib/dates";
import { categoryDef } from "@/lib/tax";


export default function EditExpensePage() {
  const searchParams = useSearchParams();
  const rowId = searchParams.get("id") ?? "";
  const LOADED = useData(async () => {
    const [expense, customers, jobs, settings] = await Promise.all([
    getExpense(rowId),
    getCustomers(),
    getJobsInRange(),
    getSettings(),
    ]);
    if (!expense) notFound();

    const media = await getExpenseMedia(expense.id);
    return { expense, customers, jobs, settings, media };
  }, []);

  if (!LOADED.data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  const { expense, customers, jobs, settings, media } = LOADED.data;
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
            expenseId={expense.id}
            label="Add a receipt photo"
          />
          <PhotoStrip media={media} />
        </div>
      </section>
    </div>
  );
}
