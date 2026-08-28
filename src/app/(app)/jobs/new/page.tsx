"use client";

import { useData } from "@/lib/use-data";
import { useSearchParams } from "next/navigation";
import { JobForm } from "@/components/JobForm";
import { PageHeader } from "@/components/ui";
import { getCustomers, getSettings } from "@/lib/queries";


export default function NewJobPage() {
  const searchParams = useSearchParams();
  const LOADED = useData(async () => {
    const [customers, settings] = await Promise.all([
    getCustomers(),
    getSettings(),
    ]);
    return { customers, settings };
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

  const { customers, settings } = LOADED.data;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Log a job"
        subtitle="Date, customer, hours, money. The totals take care of themselves."
      />

      {searchParams.get("saved") === "1" && (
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
        defaultCustomerId={searchParams.get("customer") ?? undefined}
        settings={settings}
      />
    </div>
  );
}
