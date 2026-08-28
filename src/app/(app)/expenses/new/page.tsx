"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import { ExpenseForm } from "@/components/ExpenseForm";
import { PageHeader } from "@/components/ui";
import { getCustomers, getJobsInRange, getSettings } from "@/lib/queries";


export default function NewExpensePage() {
  const searchParams = useSearchParams();
  const LOADED = useData(async () => {
    const [customers, jobs, settings] = await Promise.all([
    getCustomers(),
    getJobsInRange(),
    getSettings(),
    ]);
    return { customers, jobs, settings };
  }, [searchParams.toString()]);

  if (!LOADED.data) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  const { customers, jobs, settings } = LOADED.data;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Add expense"
        subtitle="Supplies, gas, tools, dump fees — anything the work cost you."
      />

      {searchParams.get("saved") === "1" && (
        <p
          className="mb-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          Expense saved. Here is a fresh form for the next one.
        </p>
      )}

      <ExpenseForm
        customers={customers}
        jobs={jobs.slice(0, 200)}
        mileageRate={settings.mileage_rate}
        defaultJobId={searchParams.get("job") ?? undefined}
        defaultCustomerId={searchParams.get("customer") ?? undefined}
      />
    </div>
  );
}
