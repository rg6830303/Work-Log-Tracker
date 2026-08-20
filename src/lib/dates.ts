/**
 * Calendar-date helpers.
 *
 * Job dates are stored as Postgres `date` values and handled here as plain
 * `YYYY-MM-DD` strings. Everything below constructs Dates with local
 * components (`new Date(y, m - 1, d)`) rather than `new Date("2026-03-04")`,
 * which would be parsed as UTC midnight and can slide a day backwards for
 * anyone west of Greenwich.
 */

import type { PeriodKey } from "@/lib/types";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isValidISO(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseISO(value);
  return !Number.isNaN(parsed.getTime()) && toISO(parsed) === value;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  const targetMonth = d.getMonth() + months;
  const anchor = new Date(d.getFullYear(), targetMonth, 1);
  const lastDay = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  anchor.setDate(Math.min(d.getDate(), lastDay));
  return toISO(anchor);
}

/** Weeks start on Monday. */
export function startOfWeek(iso: string): string {
  const d = parseISO(iso);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return toISO(d);
}

export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}

export function startOfMonth(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function endOfMonth(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function startOfYear(iso: string): string {
  return `${parseISO(iso).getFullYear()}-01-01`;
}

export function endOfYear(iso: string): string {
  return `${parseISO(iso).getFullYear()}-12-31`;
}

export function startOfPeriod(iso: string, period: PeriodKey): string {
  if (period === "week") return startOfWeek(iso);
  if (period === "month") return startOfMonth(iso);
  return startOfYear(iso);
}

export function endOfPeriod(iso: string, period: PeriodKey): string {
  if (period === "week") return endOfWeek(iso);
  if (period === "month") return endOfMonth(iso);
  return endOfYear(iso);
}

/** Bucket key for grouping; sorts correctly as a plain string. */
export function periodKey(iso: string, period: PeriodKey): string {
  if (period === "week") return startOfWeek(iso);
  if (period === "month") return iso.slice(0, 7);
  return iso.slice(0, 4);
}

/** Human label for a bucket key produced by `periodKey`. */
export function periodLabel(key: string, period: PeriodKey): string {
  if (period === "year") return key;
  if (period === "month") {
    const [y, m] = key.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  const start = parseISO(key);
  const end = parseISO(addDays(key, 6));
  const sameMonth = start.getMonth() === end.getMonth();
  const left = `${MONTHS_SHORT[start.getMonth()]} ${start.getDate()}`;
  const right = sameMonth
    ? `${end.getDate()}`
    : `${MONTHS_SHORT[end.getMonth()]} ${end.getDate()}`;
  return `${left} – ${right}, ${end.getFullYear()}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso || !isValidISO(iso)) return "—";
  const d = parseISO(iso);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatDateWithWeekday(iso: string | null | undefined): string {
  if (!iso || !isValidISO(iso)) return "—";
  const d = parseISO(iso);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso || !isValidISO(iso)) return "—";
  const d = parseISO(iso);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function daysBetween(fromISO: string, toISOStr: string): number {
  const a = parseISO(fromISO).getTime();
  const b = parseISO(toISOStr).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** How long a job has been sitting unpaid, in plain words. */
export function ageLabel(iso: string, reference = todayISO()): string {
  const days = daysBetween(iso, reference);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  if (days < 45) return `${days} days`;
  const months = Math.round(days / 30);
  if (months < 18) return `${months} mo`;
  return `${Math.round(days / 365)} yr`;
}

/** Named ranges used by the date-range filter. */
export function presetRange(
  preset: string,
  today = todayISO(),
): { from: string; to: string } | null {
  switch (preset) {
    case "this-week":
      return { from: startOfWeek(today), to: endOfWeek(today) };
    case "last-week": {
      const ref = addDays(startOfWeek(today), -7);
      return { from: ref, to: addDays(ref, 6) };
    }
    case "this-month":
      return { from: startOfMonth(today), to: endOfMonth(today) };
    case "last-month": {
      const ref = addMonths(startOfMonth(today), -1);
      return { from: startOfMonth(ref), to: endOfMonth(ref) };
    }
    case "this-year":
      return { from: startOfYear(today), to: endOfYear(today) };
    case "last-year": {
      const year = parseISO(today).getFullYear() - 1;
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    }
    case "last-30":
      return { from: addDays(today, -29), to: today };
    case "last-90":
      return { from: addDays(today, -89), to: today };
    default:
      return null;
  }
}

export const monthName = (index: number) => MONTHS[index] ?? "";
export const monthNameShort = (index: number) => MONTHS_SHORT[index] ?? "";
