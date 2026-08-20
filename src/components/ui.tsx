import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: "default" | "danger" | "ok" | "primary";
}) {
  const toneColor =
    tone === "danger"
      ? "rgb(var(--danger))"
      : tone === "ok"
        ? "rgb(var(--ok))"
        : tone === "primary"
          ? "rgb(var(--primary))"
          : "rgb(var(--text))";

  return (
    <div className="card p-4">
      <p className="label">{label}</p>
      <p
        className="nums mt-1.5 text-2xl font-bold tracking-tight"
        style={{ color: toneColor }}
      >
        {value}
      </p>
      {hint && <p className="muted mt-1 text-xs">{hint}</p>}
    </div>
  );
}

export function PaidChip({ paid }: { paid: boolean }) {
  return (
    <span className={paid ? "chip chip-paid" : "chip chip-unpaid"}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: "currentColor" }}
        aria-hidden
      />
      {paid ? "Paid" : "Unpaid"}
    </span>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center">
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="muted max-w-sm text-sm">{body}</p>
      {action}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="rounded-lg px-3 py-2 text-sm font-medium"
      style={{
        backgroundColor: "rgb(var(--danger-soft))",
        color: "rgb(var(--danger))",
      }}
    >
      {children}
    </p>
  );
}

export function SectionTitle({
  children,
  href,
  linkLabel,
}: {
  children: ReactNode;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
      {href && (
        <Link href={href} className="link text-sm">
          {linkLabel ?? "View all"} →
        </Link>
      )}
    </div>
  );
}

/** A labelled field wrapper used by every form. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label mb-1.5" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="muted mt-1 text-xs">{hint}</p>}
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;

  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="muted text-sm">
        Page {page} of {pageCount}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className="btn btn-sm">
            ← Previous
          </Link>
        ) : (
          <span className="btn btn-sm opacity-50">← Previous</span>
        )}
        {page < pageCount ? (
          <Link href={hrefFor(page + 1)} className="btn btn-sm">
            Next →
          </Link>
        ) : (
          <span className="btn btn-sm opacity-50">Next →</span>
        )}
      </div>
    </div>
  );
}
