import Link from "next/link";
import type { ReactNode } from "react";
import { CountUp, type CountFormat } from "@/components/CountUp";
import { stagger } from "@/lib/motion";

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
        <h1 className="anim-fade-up text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p
            className="anim-fade-up muted mt-1 text-sm"
            style={{ animationDelay: "60ms" }}
          >
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div
          className="anim-fade-up flex items-center gap-2"
          style={{ animationDelay: "120ms" }}
        >
          {actions}
        </div>
      )}
    </div>
  );
}

export function StatCard({
  label,
  value,
  amount,
  format,
  hint,
  tone = "default",
  index = 0,
}: {
  label: string;
  /** Static text, used when there is nothing to count up to. */
  value?: string;
  /**
   * When given alongside `format`, the figure animates up on mount.
   * `format` is a name rather than a function: this is a Server Component,
   * and only serialisable props may cross into the client.
   */
  amount?: number;
  format?: CountFormat;
  hint?: ReactNode;
  tone?: "default" | "danger" | "ok" | "primary";
  index?: number;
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
    <div
      className="card card-hover anim-fade-up stagger-fast p-4"
      style={stagger(index)}
    >
      <p className="label">{label}</p>
      <p
        className="nums mt-1.5 text-2xl font-bold tracking-tight"
        style={{ color: toneColor }}
      >
        {amount !== undefined && format ? (
          <CountUp value={amount} format={format} />
        ) : (
          value
        )}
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
    <div className="card anim-scale-in flex flex-col items-center gap-3 p-10 text-center">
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
      className="anim-shake rounded-lg px-3 py-2 text-sm font-medium"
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
        <Link href={href} className="link group text-sm">
          {linkLabel ?? "View all"}{" "}
          <span className="inline-block transition-transform group-hover:translate-x-0.5">
            →
          </span>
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
