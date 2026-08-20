import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JobForm } from "@/components/JobForm";
import { PageHeader } from "@/components/ui";
import { getCustomers, getJob } from "@/lib/queries";
import { formatDateWithWeekday } from "@/lib/dates";

export const metadata: Metadata = { title: "Edit job" };
export const dynamic = "force-dynamic";

export default async function EditJobPage({
  params,
}: {
  params: { id: string };
}) {
  const [job, customers] = await Promise.all([getJob(params.id), getCustomers()]);
  if (!job) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Edit job"
        subtitle={`${job.customer?.name ?? "Unknown customer"} · ${formatDateWithWeekday(job.job_date)}`}
      />
      <JobForm customers={customers} job={job} />
    </div>
  );
}
