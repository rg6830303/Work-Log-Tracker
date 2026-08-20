import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidISO, presetRange } from "@/lib/dates";
import { sortJobs, summarize, type Totals } from "@/lib/stats";
import type {
  Customer,
  JobFilters,
  JobWithCustomer,
  PaidFilter,
  SortDir,
  SortKey,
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

export async function getCustomers(): Promise<Customer[]> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .order("name", { ascending: true })
    .limit(FETCH_CAP);

  if (error) throw new Error(`Could not load customers: ${error.message}`);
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
