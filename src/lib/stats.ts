/**
 * Aggregation over a set of jobs. Every total the app shows — dashboard
 * cards, period reports, per-customer balances — is derived here, so the
 * numbers can never disagree between two screens.
 */

import { daysBetween, periodKey, periodLabel, todayISO } from "@/lib/dates";
import { EXPENSE_CATEGORIES, categoryDef, categoryLabel } from "@/lib/tax";
import type {
  Expense,
  ExpenseCategory,
  ExpenseWithLinks,
  JobWithCustomer,
  PeriodKey,
  SortDir,
  SortKey,
} from "@/lib/types";

export type Totals = {
  jobCount: number;
  paidCount: number;
  unpaidCount: number;
  /** Every hour logged in the set. */
  hours: number;
  /** Everything billed, paid or not. */
  billed: number;
  /** Money actually collected. */
  collected: number;
  /** Money still owed to you. */
  outstanding: number;
  /** Hours attached to unpaid work. */
  unpaidHours: number;
  avgHoursPerJob: number;
  avgBilledPerJob: number;
  /** Blended dollars per hour across the set; null when no hours logged. */
  avgRate: number | null;
};

export const EMPTY_TOTALS: Totals = {
  jobCount: 0,
  paidCount: 0,
  unpaidCount: 0,
  hours: 0,
  billed: 0,
  collected: 0,
  outstanding: 0,
  unpaidHours: 0,
  avgHoursPerJob: 0,
  avgBilledPerJob: 0,
  avgRate: null,
};

export function summarize(jobs: JobWithCustomer[]): Totals {
  const totals = { ...EMPTY_TOTALS };

  for (const job of jobs) {
    const hrs = Number(job.hours) || 0;
    const amount = Number(job.amount) || 0;

    totals.jobCount += 1;
    totals.hours += hrs;
    totals.billed += amount;

    if (job.paid) {
      totals.paidCount += 1;
      totals.collected += amount;
    } else {
      totals.unpaidCount += 1;
      totals.outstanding += amount;
      totals.unpaidHours += hrs;
    }
  }

  totals.hours = round2(totals.hours);
  totals.billed = round2(totals.billed);
  totals.collected = round2(totals.collected);
  totals.outstanding = round2(totals.outstanding);
  totals.unpaidHours = round2(totals.unpaidHours);
  totals.avgHoursPerJob = totals.jobCount ? round2(totals.hours / totals.jobCount) : 0;
  totals.avgBilledPerJob = totals.jobCount ? round2(totals.billed / totals.jobCount) : 0;
  totals.avgRate = totals.hours > 0 ? round2(totals.billed / totals.hours) : null;

  return totals;
}

export type PeriodBucket = {
  key: string;
  label: string;
  jobs: JobWithCustomer[];
  totals: Totals;
};

/**
 * Groups jobs into week / month / year buckets, newest first.
 */
export function groupByPeriod(
  jobs: JobWithCustomer[],
  period: PeriodKey,
): PeriodBucket[] {
  const buckets = new Map<string, JobWithCustomer[]>();

  for (const job of jobs) {
    const key = periodKey(job.job_date, period);
    const existing = buckets.get(key);
    if (existing) existing.push(job);
    else buckets.set(key, [job]);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([key, bucketJobs]) => ({
      key,
      label: periodLabel(key, period),
      jobs: bucketJobs.slice().sort((a, b) => compareDate(b, a)),
      totals: summarize(bucketJobs),
    }));
}

export type CustomerBalance = {
  customerId: string;
  name: string;
  phone: string | null;
  email: string | null;
  totals: Totals;
  jobs: JobWithCustomer[];
  /** Date of the oldest unpaid job, or null when they are square. */
  oldestUnpaidDate: string | null;
  lastJobDate: string | null;
};

/**
 * Rolls jobs up per customer. Sorted by who owes the most, then by the
 * customer who has been sitting on an invoice the longest.
 */
export function customerBalances(jobs: JobWithCustomer[]): CustomerBalance[] {
  const groups = new Map<string, JobWithCustomer[]>();

  for (const job of jobs) {
    const key = job.customer?.id ?? job.customer_id;
    const existing = groups.get(key);
    if (existing) existing.push(job);
    else groups.set(key, [job]);
  }

  const balances: CustomerBalance[] = Array.from(groups.entries()).map(
    ([customerId, customerJobs]) => {
      const sorted = customerJobs.slice().sort((a, b) => compareDate(b, a));
      const unpaid = sorted.filter((j) => !j.paid);
      const first = sorted[0];
      return {
        customerId,
        name: first.customer?.name ?? "Unknown customer",
        phone: first.customer?.phone ?? null,
        email: first.customer?.email ?? null,
        totals: summarize(sorted),
        jobs: sorted,
        oldestUnpaidDate: unpaid.length
          ? unpaid[unpaid.length - 1].job_date
          : null,
        lastJobDate: first?.job_date ?? null,
      };
    },
  );

  return balances.sort((a, b) => {
    if (b.totals.outstanding !== a.totals.outstanding) {
      return b.totals.outstanding - a.totals.outstanding;
    }
    if (a.oldestUnpaidDate && b.oldestUnpaidDate) {
      return a.oldestUnpaidDate < b.oldestUnpaidDate ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Orders a job list. `unpaidFirst` floats everything still owed to the top
 * regardless of the chosen sort — the whole point of the tracker.
 */
export function sortJobs(
  jobs: JobWithCustomer[],
  sort: SortKey,
  dir: SortDir,
  unpaidFirst: boolean,
): JobWithCustomer[] {
  const factor = dir === "asc" ? 1 : -1;

  return jobs.slice().sort((a, b) => {
    if (unpaidFirst && a.paid !== b.paid) return a.paid ? 1 : -1;

    let result = 0;
    switch (sort) {
      case "customer": {
        const an = a.customer?.name ?? "";
        const bn = b.customer?.name ?? "";
        result = an.localeCompare(bn, undefined, { sensitivity: "base" });
        if (result === 0) result = compareDate(a, b);
        break;
      }
      case "amount":
        result = (Number(a.amount) || 0) - (Number(b.amount) || 0);
        if (result === 0) result = compareDate(a, b);
        break;
      case "hours":
        result = (Number(a.hours) || 0) - (Number(b.hours) || 0);
        if (result === 0) result = compareDate(a, b);
        break;
      case "created":
        result = a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
        break;
      case "date":
      default:
        result = compareDate(a, b);
        break;
    }

    return result * factor;
  });
}

/** Oldest-first comparison on job date, tie-broken by insertion order. */
function compareDate(a: JobWithCustomer, b: JobWithCustomer): number {
  if (a.job_date !== b.job_date) return a.job_date < b.job_date ? -1 : 1;
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
}

/** Unpaid jobs, oldest debt first — the "who owes me" ordering. */
export function unpaidOldestFirst(jobs: JobWithCustomer[]): JobWithCustomer[] {
  return jobs.filter((j) => !j.paid).sort((a, b) => compareDate(a, b));
}

/** Simple aging buckets for outstanding money. */
export type AgingBuckets = {
  current: number;
  days30: number;
  days60: number;
  days90plus: number;
};

export function agingBuckets(
  jobs: JobWithCustomer[],
  today = todayISO(),
): AgingBuckets {
  const buckets: AgingBuckets = { current: 0, days30: 0, days60: 0, days90plus: 0 };

  for (const job of jobs) {
    if (job.paid) continue;
    const amount = Number(job.amount) || 0;
    const age = daysBetween(job.job_date, today);
    if (age < 30) buckets.current += amount;
    else if (age < 60) buckets.days30 += amount;
    else if (age < 90) buckets.days60 += amount;
    else buckets.days90plus += amount;
  }

  buckets.current = round2(buckets.current);
  buckets.days30 = round2(buckets.days30);
  buckets.days60 = round2(buckets.days60);
  buckets.days90plus = round2(buckets.days90plus);
  return buckets;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* =====================================================================
 * Expenses
 * ---------------------------------------------------------------------
 * Deliberately kept apart from `summarize()` above. That function feeds
 * the dashboard, the reports table, the money-owed screen, the customer
 * balances and the sidebar badge; folding expenses into it would quietly
 * change five numbers the user already trusts. Expenses get their own
 * totals, and profit is worked out by combining the two.
 * ===================================================================== */

export type ExpenseTotals = {
  count: number;
  /** Everything spent, before any business-use share is applied. */
  spent: number;
  /** The share that counts as a business expense (spent x deductible_pct). */
  deductible: number;
  /** Spent on a customer's behalf and not yet paid back. */
  awaitingReimbursement: number;
  miles: number;
};

export const EMPTY_EXPENSE_TOTALS: ExpenseTotals = {
  count: 0,
  spent: 0,
  deductible: 0,
  awaitingReimbursement: 0,
  miles: 0,
};

export function summarizeExpenses(expenses: Expense[]): ExpenseTotals {
  const totals = { ...EMPTY_EXPENSE_TOTALS };

  for (const expense of expenses) {
    const amount = Number(expense.amount) || 0;
    const pct = Number(expense.deductible_pct);

    totals.count += 1;
    totals.spent += amount;
    totals.deductible += amount * (Number.isFinite(pct) ? pct : 100) / 100;
    totals.miles += Number(expense.miles) || 0;

    if (expense.billable && !expense.reimbursed) {
      totals.awaitingReimbursement += amount;
    }
  }

  totals.spent = round2(totals.spent);
  totals.deductible = round2(totals.deductible);
  totals.awaitingReimbursement = round2(totals.awaitingReimbursement);
  totals.miles = round2(totals.miles);
  return totals;
}

export type CategoryTotal = {
  key: ExpenseCategory;
  label: string;
  scheduleC: string;
  totals: ExpenseTotals;
};

/**
 * Every category that has something in it, biggest spend first. Empty
 * categories are dropped — a tax summary listing fourteen zeroes is
 * harder to read than one listing the five things you actually bought.
 */
export function expensesByCategory(expenses: Expense[]): CategoryTotal[] {
  const groups = new Map<ExpenseCategory, Expense[]>();

  for (const expense of expenses) {
    const existing = groups.get(expense.category);
    if (existing) existing.push(expense);
    else groups.set(expense.category, [expense]);
  }

  return EXPENSE_CATEGORIES.filter((category) => groups.has(category.key))
    .map((category) => ({
      key: category.key,
      label: category.label,
      scheduleC: `Line ${category.line} — ${category.lineLabel}`,
      totals: summarizeExpenses(groups.get(category.key)!),
    }))
    .sort((a, b) => b.totals.spent - a.totals.spent);
}

export type Profit = {
  /** Money that actually came in. */
  collected: number;
  /** Everything billed, paid or not. */
  billed: number;
  spent: number;
  deductible: number;
  /** collected − spent. What is really left over. */
  net: number;
  /** billed − spent. What is left once everyone pays up. */
  netIfAllPaid: number;
  /** Share of collected money kept, or null when nothing came in. */
  margin: number | null;
};

export function profit(totals: Totals, expenses: ExpenseTotals): Profit {
  const net = round2(totals.collected - expenses.spent);
  return {
    collected: totals.collected,
    billed: totals.billed,
    spent: expenses.spent,
    deductible: expenses.deductible,
    net,
    netIfAllPaid: round2(totals.billed - expenses.spent),
    margin: totals.collected > 0 ? round2((net / totals.collected) * 100) : null,
  };
}

export type ExpenseBucket = {
  key: string;
  label: string;
  expenses: ExpenseWithLinks[];
  totals: ExpenseTotals;
};

/** Same week/month/year buckets as `groupByPeriod`, for expenses. */
export function groupExpensesByPeriod(
  expenses: ExpenseWithLinks[],
  period: PeriodKey,
): ExpenseBucket[] {
  const buckets = new Map<string, ExpenseWithLinks[]>();

  for (const expense of expenses) {
    const key = periodKey(expense.expense_date, period);
    const existing = buckets.get(key);
    if (existing) existing.push(expense);
    else buckets.set(key, [expense]);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .map(([key, rows]) => ({
      key,
      label: periodLabel(key, period),
      expenses: rows
        .slice()
        .sort((a, b) => (a.expense_date < b.expense_date ? 1 : -1)),
      totals: summarizeExpenses(rows),
    }));
}

/** Total spend attached to one job — used for per-job profit. */
export function expensesForJob(
  expenses: Expense[],
  jobId: string,
): ExpenseTotals {
  return summarizeExpenses(expenses.filter((e) => e.job_id === jobId));
}

/** Re-exported so screens need only import from here. */
export { categoryDef, categoryLabel };
