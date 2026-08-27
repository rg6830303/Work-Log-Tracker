import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidISO, presetRange } from "@/lib/dates";
import { isExpenseCategory } from "@/lib/tax";
import {
  sortJobs,
  summarize,
  summarizeExpenses,
  type ExpenseTotals,
  type Totals,
} from "@/lib/stats";
import {
  DEFAULT_SETTINGS,
  type AdminAccount,
  type Customer,
  type ExpenseFilters,
  type ExpenseWithLinks,
  type JobFilters,
  type JobWithCustomer,
  type Media,
  type MediaWithUrl,
  type PaidFilter,
  type Settings,
  type SortDir,
  type SortKey,
  type UserSettings,
} from "@/lib/types";

/** Columns every list view needs, with the customer joined in. */
const JOB_SELECT = "*, customer:customers(id, name, phone, email)";

/**
 * Upper bound on rows pulled into a single view. Sorting by customer name
 * and "unpaid first" both need the full result set in memory, which is fine
 * for a personal work log; this cap keeps a runaway query from blowing up
 * the page if one ever grows past it.
 */
export const FETCH_CAP = 2000;
export const PAGE_SIZE = 50;

export { DEFAULT_FILTERS } from "@/lib/filters-defaults";

/** Parses `searchParams` into a validated filter object. */
export function parseFilters(
  params: Record<string, string | string[] | undefined>,
): JobFilters {
  // Last value wins: the filter form pairs a hidden "off" input with each
  // checkbox so that unticking one actually sends a value.
  const read = (key: string): string | null => {
    const value = params[key];
    const raw = Array.isArray(value) ? value[value.length - 1] : value;
    return raw && raw.length ? raw : null;
  };

  const status = read("status");
  const sort = read("sort");
  const dir = read("dir");
  const from = read("from");
  const to = read("to");
  const page = Number.parseInt(read("page") ?? "1", 10);
  const unpaidFirst = read("unpaidFirst");

  // A named range fills in from/to, but explicit dates always win.
  const range = read("range");
  const resolved = range ? presetRange(range) : null;

  return {
    q: (read("q") ?? "").slice(0, 120),
    status: (["all", "unpaid", "paid"] as PaidFilter[]).includes(
      status as PaidFilter,
    )
      ? (status as PaidFilter)
      : "all",
    customerId: read("customer"),
    range: resolved ? range : null,
    from: isValidISO(from) ? from : (resolved?.from ?? null),
    to: isValidISO(to) ? to : (resolved?.to ?? null),
    sort: (["date", "customer", "amount", "hours", "created"] as SortKey[]).includes(
      sort as SortKey,
    )
      ? (sort as SortKey)
      : "date",
    dir: dir === "asc" ? "asc" : ("desc" as SortDir),
    // Unpaid-first is the default; only an explicit "0" turns it off.
    unpaidFirst: unpaidFirst !== "0",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export type JobsResult = {
  jobs: JobWithCustomer[];
  /** Totals across every row matching the filters, not just this page. */
  totals: Totals;
  matched: number;
  page: number;
  pageCount: number;
  capped: boolean;
};

/**
 * Fetches jobs matching the filters. Filtering happens in Postgres; the
 * final ordering and pagination happen here so that sorting by customer
 * name and floating unpaid work to the top stay correct across the whole
 * result set rather than one page of it.
 */
export async function getJobs(filters: JobFilters): Promise<JobsResult> {
  const supabase = createSupabaseServerClient();

  let query = supabase.from("jobs").select(JOB_SELECT).limit(FETCH_CAP);

  if (filters.status === "unpaid") query = query.eq("paid", false);
  if (filters.status === "paid") query = query.eq("paid", true);
  if (filters.customerId) query = query.eq("customer_id", filters.customerId);
  if (filters.from) query = query.gte("job_date", filters.from);
  if (filters.to) query = query.lte("job_date", filters.to);

  const term = sanitizeSearch(filters.q);
  if (term) {
    // Free-text search spans the job's own text plus the customer's name,
    // so the customer match is resolved to ids first.
    const { data: matches } = await supabase
      .from("customers")
      .select("id")
      .ilike("name", `%${term}%`)
      .limit(200);

    const clauses = [`description.ilike.%${term}%`, `address.ilike.%${term}%`];
    const ids = (matches ?? []).map((row) => row.id);
    if (ids.length) clauses.push(`customer_id.in.(${ids.join(",")})`);
    query = query.or(clauses.join(","));
  }

  const { data, error } = await query.order("job_date", { ascending: false });
  if (error) throw new Error(`Could not load jobs: ${error.message}`);

  const rows = (data ?? []) as unknown as JobWithCustomer[];
  const ordered = sortJobs(rows, filters.sort, filters.dir, filters.unpaidFirst);

  const pageCount = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;

  return {
    jobs: ordered.slice(start, start + PAGE_SIZE),
    totals: summarize(ordered),
    matched: ordered.length,
    page,
    pageCount,
    capped: rows.length >= FETCH_CAP,
  };
}

/** Every job in a date range (or all of them), newest first. */
export async function getJobsInRange(
  from?: string | null,
  to?: string | null,
): Promise<JobWithCustomer[]> {
  const supabase = createSupabaseServerClient();
  let query = supabase.from("jobs").select(JOB_SELECT).limit(FETCH_CAP);
  if (from) query = query.gte("job_date", from);
  if (to) query = query.lte("job_date", to);

  const { data, error } = await query.order("job_date", { ascending: false });
  if (error) throw new Error(`Could not load jobs: ${error.message}`);
  return (data ?? []) as unknown as JobWithCustomer[];
}

/** Only the jobs that still owe money, oldest debt first. */
export async function getUnpaidJobs(): Promise<JobWithCustomer[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_SELECT)
    .eq("paid", false)
    .order("job_date", { ascending: true })
    .limit(FETCH_CAP);

  if (error) throw new Error(`Could not load unpaid jobs: ${error.message}`);
  return (data ?? []) as unknown as JobWithCustomer[];
}

export async function getJob(id: string): Promise<JobWithCustomer | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load job: ${error.message}`);
  return (data as unknown as JobWithCustomer) ?? null;
}

/**
 * Live customers — everything not sitting in the Trash.
 *
 * Note what is deliberately NOT filtered anywhere else in this file:
 * archiving a customer hides them from the customer list, but their jobs
 * stay in the log and keep counting towards every total. Archiving tidies
 * your contacts; it does not rewrite your books. That is the whole reason
 * the sweep is safe to run unattended.
 */
export async function getCustomers(): Promise<Customer[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .is("deleted_at", null)
    .order("pinned", { ascending: false })
    .order("name", { ascending: true })
    .limit(FETCH_CAP);

  if (error) throw new Error(`Could not load customers: ${error.message}`);
  return (data ?? []) as Customer[];
}

/** What is in the Trash, most recently archived first. */
export async function getArchivedCustomers(): Promise<Customer[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(FETCH_CAP);

  if (error) throw new Error(`Could not load the trash: ${error.message}`);
  return (data ?? []) as Customer[];
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Could not load customer: ${error.message}`);
  return (data as Customer) ?? null;
}

export async function getCustomerJobs(customerId: string): Promise<JobWithCustomer[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_SELECT)
    .eq("customer_id", customerId)
    .order("job_date", { ascending: false })
    .limit(FETCH_CAP);

  if (error) throw new Error(`Could not load customer jobs: ${error.message}`);
  return (data ?? []) as unknown as JobWithCustomer[];
}

/**
 * PostgREST's `or=` filter is a comma-separated list wrapped in parens, so
 * strip the characters that would break out of the clause.
 */
function sanitizeSearch(raw: string): string {
  return raw.trim().replace(/[,()\\%*]/g, " ").replace(/\s+/g, " ").trim();
}

/* =====================================================================
 * Account settings
 * ===================================================================== */

/**
 * Settings for the signed-in user, falling back to the shipped defaults
 * when no row exists yet.
 *
 * There is no trigger creating this row at signup on purpose: the app has
 * no service-role key, provisioning happens in SQL, and a missing row must
 * never be able to break a screen. The row is created the first time
 * Settings is saved.
 */
export async function getSettings(): Promise<Settings> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_settings")
    .select("*")
    .maybeSingle();

  // A missing row, or a database where setup has not run, must not take
  // the whole app down — the defaults are a complete, working answer.
  if (error || !data) return { ...DEFAULT_SETTINGS };

  const row = data as UserSettings;
  return {
    require_address: row.require_address,
    require_description: row.require_description,
    require_hours: row.require_hours,
    require_amount: row.require_amount,
    customer_retention: row.customer_retention,
    trash_grace_days: row.trash_grace_days,
    default_hourly_rate:
      row.default_hourly_rate === null ? null : Number(row.default_hourly_rate),
    mileage_rate: Number(row.mileage_rate),
    last_sweep_at: row.last_sweep_at,
  };
}

/* =====================================================================
 * Auto-delete
 * ===================================================================== */

export type ArchiveCandidate = {
  id: string;
  name: string;
  last_activity: string;
  job_count: number;
  outstanding: number;
};

/**
 * Exactly what the sweep would archive if it ran right now. Settings shows
 * this list before anything happens, so auto-delete is never a surprise.
 */
export async function getArchiveCandidates(
  userId: string,
): Promise<ArchiveCandidate[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.rpc("customers_due_for_archive", {
    p_user_id: userId,
  });

  if (error) return [];
  return ((data ?? []) as ArchiveCandidate[]).map((row) => ({
    ...row,
    job_count: Number(row.job_count),
    outstanding: Number(row.outstanding),
  }));
}

/* =====================================================================
 * Expenses
 * ===================================================================== */

const EXPENSE_SELECT =
  "*, customer:customers(id, name), job:jobs(id, job_date, description)";

/** Parses `searchParams` for the expenses list. */
export function parseExpenseFilters(
  params: Record<string, string | string[] | undefined>,
): ExpenseFilters {
  const read = (key: string): string | null => {
    const value = params[key];
    const raw = Array.isArray(value) ? value[value.length - 1] : value;
    return raw && raw.length ? raw : null;
  };

  const from = read("from");
  const to = read("to");
  const page = Number.parseInt(read("page") ?? "1", 10);
  const range = read("range");
  const resolved = range ? presetRange(range) : null;
  const category = read("category");

  return {
    q: (read("q") ?? "").slice(0, 120),
    category: isExpenseCategory(category) ? category : "all",
    customerId: read("customer"),
    range: resolved ? range : null,
    from: isValidISO(from) ? from : (resolved?.from ?? null),
    to: isValidISO(to) ? to : (resolved?.to ?? null),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export type ExpensesResult = {
  expenses: ExpenseWithLinks[];
  totals: ExpenseTotals;
  matched: number;
  page: number;
  pageCount: number;
  capped: boolean;
};

export async function getExpenses(
  filters: ExpenseFilters,
): Promise<ExpensesResult> {
  const supabase = createSupabaseServerClient();

  let query = supabase.from("expenses").select(EXPENSE_SELECT).limit(FETCH_CAP);

  if (filters.category !== "all") query = query.eq("category", filters.category);
  if (filters.customerId) query = query.eq("customer_id", filters.customerId);
  if (filters.from) query = query.gte("expense_date", filters.from);
  if (filters.to) query = query.lte("expense_date", filters.to);

  const term = sanitizeSearch(filters.q);
  if (term) {
    query = query.or("vendor.ilike.%" + term + "%,notes.ilike.%" + term + "%");
  }

  const { data, error } = await query.order("expense_date", {
    ascending: false,
  });
  if (error) throw new Error("Could not load expenses: " + error.message);

  const rows = (data ?? []) as unknown as ExpenseWithLinks[];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;

  return {
    expenses: rows.slice(start, start + PAGE_SIZE),
    totals: summarizeExpenses(rows),
    matched: rows.length,
    page,
    pageCount,
    capped: rows.length >= FETCH_CAP,
  };
}

/** Every expense in a date range (or all of them), newest first. */
export async function getExpensesInRange(
  from?: string | null,
  to?: string | null,
): Promise<ExpenseWithLinks[]> {
  const supabase = createSupabaseServerClient();
  let query = supabase.from("expenses").select(EXPENSE_SELECT).limit(FETCH_CAP);
  if (from) query = query.gte("expense_date", from);
  if (to) query = query.lte("expense_date", to);

  const { data, error } = await query.order("expense_date", {
    ascending: false,
  });
  if (error) throw new Error("Could not load expenses: " + error.message);
  return (data ?? []) as unknown as ExpenseWithLinks[];
}

export async function getExpense(id: string): Promise<ExpenseWithLinks | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(EXPENSE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error("Could not load expense: " + error.message);
  return (data as unknown as ExpenseWithLinks) ?? null;
}

/** Expenses attached to one job — used for per-job profit. */
export async function getExpensesForJob(
  jobId: string,
): Promise<ExpenseWithLinks[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(EXPENSE_SELECT)
    .eq("job_id", jobId)
    .order("expense_date", { ascending: false });

  if (error) throw new Error("Could not load expenses: " + error.message);
  return (data ?? []) as unknown as ExpenseWithLinks[];
}

/* =====================================================================
 * Photos
 * ===================================================================== */

export const MEDIA_BUCKET = "work-log-media";

/**
 * How long a photo link stays valid. Long enough to look through a job,
 * short enough that a copied URL is not a permanent public address.
 */
const SIGNED_URL_TTL = 60 * 60;

/**
 * Attaches a short-lived signed URL to each row. The bucket is private, so
 * no file has a permanent public address — every render mints fresh links,
 * which is fine because these pages are already `force-dynamic`.
 */
async function withSignedUrls(rows: Media[]): Promise<MediaWithUrl[]> {
  if (!rows.length) return [];

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(
      rows.map((row) => row.storage_path),
      SIGNED_URL_TTL,
    );

  if (error || !data) return rows.map((row) => ({ ...row, url: null }));

  const byPath = new Map(
    data.map((entry) => [entry.path ?? "", entry.signedUrl ?? null]),
  );
  return rows.map((row) => ({
    ...row,
    url: byPath.get(row.storage_path) ?? null,
  }));
}

export async function getJobMedia(jobId: string): Promise<MediaWithUrl[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media")
    .select("*")
    .eq("job_id", jobId)
    .order("created_at", { ascending: true });

  if (error) return [];
  return withSignedUrls((data ?? []) as Media[]);
}

export async function getExpenseMedia(
  expenseId: string,
): Promise<MediaWithUrl[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media")
    .select("*")
    .eq("expense_id", expenseId)
    .order("created_at", { ascending: true });

  if (error) return [];
  return withSignedUrls((data ?? []) as Media[]);
}

/** How many photos each of these jobs has, for the list badges. */
export async function getMediaCounts(
  jobIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!jobIds.length) return counts;

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("media")
    .select("job_id")
    .in("job_id", jobIds);

  if (error) return counts;
  for (const row of (data ?? []) as { job_id: string | null }[]) {
    if (!row.job_id) continue;
    counts.set(row.job_id, (counts.get(row.job_id) ?? 0) + 1);
  }
  return counts;
}

/**
 * Runs the auto-delete sweep if it is due, and returns how many customers
 * were archived.
 *
 * Called from the app layout, so it happens on its own without a cron job,
 * a scheduled function, or a service-role key — three things this app
 * deliberately does not have. The throttle means it is one extra round
 * trip per day, not per page view.
 *
 * Never throws: if the sweep fails, the page it was called from still
 * renders. Tidying up is a convenience, not a precondition for reading
 * your own work log.
 */
export async function sweepIfDue(): Promise<number> {
  try {
    const settings = await getSettings();

    // Off by default, and off means off — no query, no work.
    if (settings.customer_retention === "never") return 0;

    if (settings.last_sweep_at) {
      const last = new Date(settings.last_sweep_at).getTime();
      if (Number.isFinite(last) && Date.now() - last < 24 * 60 * 60 * 1000) {
        return 0;
      }
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc("sweep_customers");
    if (error) return 0;
    return Number(data) || 0;
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------------------
// Account administration
// ---------------------------------------------------------------------

/**
 * Three answers, not two.
 *
 * "not-installed" exists because of a failure mode this project has hit
 * before: new code deploys, the SQL behind it does not get re-run, and the
 * feature simply is not there — with the app cheerfully showing the same
 * screen as an account that was never allowed to use it. Telling those two
 * apart is the difference between a five-minute fix and an afternoon.
 */
export type AdminStatus = "admin" | "not-admin" | "not-installed";

export async function getAdminStatus(): Promise<AdminStatus> {
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc("is_app_admin");

    if (error) {
      // PostgREST reports an unknown function as PGRST202. The message
      // check covers older versions and the "schema cache" phrasing.
      const missing =
        error.code === "PGRST202" ||
        error.code === "42883" ||
        /could not find the function|does not exist|schema cache/i.test(
          error.message ?? "",
        );
      return missing ? "not-installed" : "not-admin";
    }

    return data === true ? "admin" : "not-admin";
  } catch {
    return "not-admin";
  }
}

/**
 * Whether the signed-in account may manage other accounts.
 *
 * Answered by the database, not by comparing usernames here. The console
 * and every action behind it ask this question independently, and the
 * database asks it again inside each function — hiding the nav link is a
 * courtesy, never the control.
 */
export async function isAdmin(): Promise<boolean> {
  return (await getAdminStatus()) === "admin";
}

/**
 * Every account, for the admin console. Returns an empty list rather than
 * throwing when the caller is not an administrator, so a page that renders
 * this by mistake shows nothing instead of an error.
 */
export async function getAccounts(): Promise<AdminAccount[]> {
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc("admin_list_users");
    if (error || !data) return [];

    return data.map((row) => ({
      ...row,
      job_count: Number(row.job_count) || 0,
      customer_count: Number(row.customer_count) || 0,
      expense_count: Number(row.expense_count) || 0,
    }));
  } catch {
    return [];
  }
}
