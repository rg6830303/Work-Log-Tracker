"use client";

import { useSearchParams } from "next/navigation";
import { useData } from "@/lib/use-data";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobForm } from "@/components/JobForm";
import { ExpensesTable } from "@/components/ExpensesTable";
import { PhotoStrip } from "@/components/PhotoStrip";
import { PhotoUploader } from "@/components/PhotoUploader";
import { PageHeader, SectionTitle, StatCard } from "@/components/ui";
import { PlusIcon } from "@/components/icons";
import {
  getCustomers,
  getExpensesForJob,
  getJob,
  getJobMedia,
  getSettings,
} from "@/lib/queries";
import { formatDateWithWeekday } from "@/lib/dates";
import { money } from "@/lib/format";
import { summarizeExpenses } from "@/lib/stats";


export default function EditJobPage() {
  const searchParams = useSearchParams();
  const rowId = searchParams.get("id") ?? "";
  const LOADED = useData(async () => {
    const [job, customers, settings] = await Promise.all([
    getJob(rowId),
    getCustomers(),
    getSettings(),
    ]);
    if (!job) notFound();

    const [media, expenses] = await Promise.all([
    getJobMedia(job.id),
    getExpensesForJob(job.id),
    ]);
    return { job, customers, settings, media, expenses };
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

  const { job, customers, settings, media, expenses } = LOADED.data;

  const spend = summarizeExpenses(expenses);
  const billed = Number(job.amount) || 0;
  const netProfit = Math.round((billed - spend.spent) * 100) / 100;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Edit job"
        subtitle={`${job.customer?.name ?? "Unknown customer"} · ${formatDateWithWeekday(job.job_date)}`}
      />

      <JobForm customers={customers} job={job} settings={settings} />

      {/* ---------------------------------------------------------------- */}
      <section className="mt-8">
        <SectionTitle>Photos</SectionTitle>
        <div className="space-y-4">
          <PhotoUploader
            jobId={job.id}
          />
          <PhotoStrip media={media} />
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">
            What this job cost
          </h2>
          <Link
            href={`/expenses/new?job=${job.id}${
              job.customer_id ? `&customer=${job.customer_id}` : ""
            }`}
            className="btn btn-sm"
          >
            <PlusIcon className="h-3.5 w-3.5" /> Add expense
          </Link>
        </div>

        {expenses.length > 0 ? (
          <>
            <div className="mb-4 grid grid-cols-3 gap-3">
              <StatCard index={0} label="Billed" amount={billed} format="money" />
              <StatCard
                index={1}
                label="Spent"
                amount={spend.spent}
                format="money"
                tone="danger"
              />
              <StatCard
                index={2}
                label="Left over"
                amount={netProfit}
                format="money"
                hint={
                  billed > 0
                    ? `${Math.round((netProfit / billed) * 100)}% of what you billed`
                    : undefined
                }
                tone={netProfit >= 0 ? "ok" : "danger"}
              />
            </div>
            <ExpensesTable expenses={expenses} />
          </>
        ) : (
          <p className="muted text-sm">
            Nothing logged against this job yet. Add the materials and the gas
            and you will see what you actually cleared on it — the numbers
            above bill {money(billed)} with no costs taken off.
          </p>
        )}
      </section>
    </div>
  );
}
