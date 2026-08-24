import type { Metadata } from "next";
import { JobForm } from "@/components/JobForm";
import { PageHeader } from "@/components/ui";
import { getCustomers, getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Log a job" };
export const dynamic = "force-dynamic";

export default async function NewJobPage({
  searchParams,
}: {
  searchParams: { customer?: string; saved?: string };
}) {
  const [customers, settings] = await Promise.all([
    getCustomers(),
    getSettings(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Log a job"
        subtitle="Date, customer, hours, money. The totals take care of themselves."
      />

      {searchParams.saved === "1" && (
        <p
          className="mb-4 rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--ok-soft))",
            color: "rgb(var(--ok))",
          }}
        >
          Job saved. Here is a fresh form for the next one.
        </p>
      )}

      <JobForm
        customers={customers}
        defaultCustomerId={searchParams.customer}
        settings={settings}
      />
    </div>
  );
}
