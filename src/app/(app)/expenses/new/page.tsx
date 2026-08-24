import type { Metadata } from "next";
import { ExpenseForm } from "@/components/ExpenseForm";
import { PageHeader } from "@/components/ui";
import { getCustomers, getJobsInRange, getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Add expense" };
export const dynamic = "force-dynamic";

export default async function NewExpensePage({
  searchParams,
}: {
  searchParams: { job?: string; customer?: string; saved?: string };
}) {
  const [customers, jobs, settings] = await Promise.all([
    getCustomers(),
    getJobsInRange(),
    getSettings(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Add expense"
        subtitle="Supplies, gas, tools, dump fees — anything the work cost you."
      />

      {searchParams.saved === "1" && (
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
        defaultJobId={searchParams.job}
        defaultCustomerId={searchParams.customer}
      />
    </div>
  );
}
