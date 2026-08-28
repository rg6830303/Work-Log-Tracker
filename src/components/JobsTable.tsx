import Link from "next/link";
import { setJobPaid } from "@/lib/mutations";
import { SubmitButton } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { PaidChip } from "@/components/ui";
import { CheckIcon, MapPinIcon, UndoIcon } from "@/components/icons";
import { ageLabel, daysBetween, formatDate, todayISO } from "@/lib/dates";
import { hoursNumber, money, rateLabel } from "@/lib/format";
import { stagger } from "@/lib/motion";
import type { JobWithCustomer, SortDir, SortKey } from "@/lib/types";

/** How old an unpaid job has to be before it gets an "overdue" flag. */
const OVERDUE_DAYS = 30;

type SortLink = { key: SortKey; label: string; href: string };

export function JobsTable({
  jobs,
  showCustomer = true,
  sortLinks,
  activeSort,
  activeDir,
}: {
  jobs: JobWithCustomer[];
  showCustomer?: boolean;
  sortLinks?: SortLink[];
  activeSort?: SortKey;
  activeDir?: SortDir;
}) {
  const today = todayISO();

  return (
    <>
      {/* Desktop: a proper table, because money reads best in columns. */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full border-collapse text-sm">
          <thead style={{ backgroundColor: "rgb(var(--surface-2))" }}>
            <tr>
              <th className="table-head w-[104px]">
                {headerCell("Status", "date", sortLinks, activeSort, activeDir, true)}
              </th>
              <th className="table-head w-[124px]">
                {headerCell("Date", "date", sortLinks, activeSort, activeDir)}
              </th>
              {showCustomer && (
                <th className="table-head">
                  {headerCell("Customer", "customer", sortLinks, activeSort, activeDir)}
                </th>
              )}
              <th className="table-head">Job</th>
              <th className="table-head w-[86px] text-right">
                {headerCell("Hours", "hours", sortLinks, activeSort, activeDir)}
              </th>
              <th className="table-head w-[110px] text-right">
                {headerCell("Amount", "amount", sortLinks, activeSort, activeDir)}
              </th>
              <th className="table-head w-[96px] text-right">Rate</th>
              <th className="table-head w-[184px] text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-row">
            {jobs.map((job, index) => {
              const overdue =
                !job.paid && Number(job.amount) > 0 &&
                daysBetween(job.job_date, today) >= OVERDUE_DAYS;

              return (
                <tr
                  key={job.id}
                  className="row-hover anim-fade-up stagger-fast align-top"
                  style={{
                    ...stagger(index),
                    ...(job.paid
                      ? {}
                      : { boxShadow: "inset 3px 0 0 0 rgb(var(--danger))" }),
                  }}
                >
                  <td className="px-3 py-3">
                    <PaidChip paid={job.paid} />
                    {overdue && (
                      <span className="chip chip-warn mt-1 block w-fit">
                        {ageLabel(job.job_date, today)} old
                      </span>
                    )}
                  </td>
                  <td className="nums px-3 py-3 font-medium">
                    {formatDate(job.job_date)}
                  </td>
                  {showCustomer && (
                    <td className="px-3 py-3">
                      <Link
                        href={`/customers/view/?id=${job.customer_id}`}
                        className="font-semibold hover:underline"
                      >
                        {job.customer?.name ?? "Unknown"}
                      </Link>
                    </td>
                  )}
                  <td className="px-3 py-3">
                    {job.description ? (
                      <p className="line-clamp-2">{job.description}</p>
                    ) : (
                      <span className="muted">—</span>
                    )}
                    {job.address && (
                      <p className="muted mt-0.5 flex items-start gap-1 text-xs">
                        <MapPinIcon className="mt-px h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-1">{job.address}</span>
                      </p>
                    )}
                  </td>
                  <td className="nums px-3 py-3 text-right font-medium">
                    {hoursNumber(job.hours)}
                  </td>
                  <td className="nums px-3 py-3 text-right font-semibold">
                    {money(job.amount)}
                  </td>
                  <td className="nums muted px-3 py-3 text-right text-xs">
                    {rateLabel(Number(job.amount), Number(job.hours))}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <PaidToggle job={job} />
                      <Link href={`/jobs/edit/?id=${job.id}`} className="btn btn-sm">
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards. */}
      <ul className="space-y-3 md:hidden">
        {jobs.map((job, index) => {
          const overdue =
            !job.paid && Number(job.amount) > 0 &&
            daysBetween(job.job_date, today) >= OVERDUE_DAYS;

          return (
            <li
              key={job.id}
              className="card card-hover anim-fade-up stagger-fast p-4"
              style={{
                ...stagger(index),
                ...(job.paid
                  ? {}
                  : { boxShadow: "inset 3px 0 0 0 rgb(var(--danger))" }),
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {showCustomer && (
                    <Link
                      href={`/customers/view/?id=${job.customer_id}`}
                      className="block truncate font-semibold"
                    >
                      {job.customer?.name ?? "Unknown"}
                    </Link>
                  )}
                  <p className="nums muted text-xs">{formatDate(job.job_date)}</p>
                </div>
                <p className="nums shrink-0 text-lg font-bold">{money(job.amount)}</p>
              </div>

              {job.description && (
                <p className="mt-2 line-clamp-2 text-sm">{job.description}</p>
              )}
              {job.address && (
                <p className="muted mt-1 flex items-start gap-1 text-xs">
                  <MapPinIcon className="mt-px h-3.5 w-3.5 shrink-0" />
                  <span>{job.address}</span>
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <PaidChip paid={job.paid} />
                {overdue && (
                  <span className="chip chip-warn">
                    {ageLabel(job.job_date, today)} old
                  </span>
                )}
                <span className="chip chip-neutral nums">
                  {hoursNumber(job.hours)} hr
                </span>
                <span className="chip chip-neutral nums">
                  {rateLabel(Number(job.amount), Number(job.hours))}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <PaidToggle job={job} full />
                <Link href={`/jobs/edit/?id=${job.id}`} className="btn btn-sm flex-1">
                  Edit
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PaidToggle({ job, full = false }: { job: JobWithCustomer; full?: boolean }) {
  return (
    <ActionForm action={setJobPaid} className={full ? "flex-1" : undefined}>
      <input type="hidden" name="id" value={job.id} />
      <input type="hidden" name="paid" value={job.paid ? "false" : "true"} />
      <SubmitButton
        className={`btn btn-sm ${full ? "w-full" : ""} ${
          job.paid ? "" : "btn-primary"
        }`}
        pendingLabel="…"
        title={job.paid ? "Move back to unpaid" : "Mark this job as paid"}
      >
        {job.paid ? (
          <>
            <UndoIcon className="h-3.5 w-3.5" /> Unpaid
          </>
        ) : (
          <>
            <CheckIcon className="h-3.5 w-3.5" /> Mark paid
          </>
        )}
      </SubmitButton>
    </ActionForm>
  );
}

function headerCell(
  label: string,
  key: SortKey,
  sortLinks: SortLink[] | undefined,
  activeSort: SortKey | undefined,
  activeDir: SortDir | undefined,
  plainLabel = false,
) {
  const link = sortLinks?.find((entry) => entry.key === key);
  if (!link || plainLabel) return label;

  const active = activeSort === key;
  return (
    <Link
      href={link.href}
      className="inline-flex items-center gap-1 hover:underline"
      style={active ? { color: "rgb(var(--primary))" } : undefined}
    >
      {label}
      <span aria-hidden className={active ? "" : "opacity-30"}>
        {active && activeDir === "asc" ? "▲" : "▼"}
      </span>
    </Link>
  );
}
