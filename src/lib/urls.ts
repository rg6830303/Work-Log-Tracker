import { DEFAULT_FILTERS } from "@/lib/filters-defaults";
import type { JobFilters } from "@/lib/types";

/**
 * Rebuilds the jobs-list query string, dropping anything left at its
 * default so shared links stay readable.
 */
export function jobsHref(
  filters: JobFilters,
  overrides: Partial<JobFilters> = {},
): string {
  const merged: JobFilters = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (merged.q) params.set("q", merged.q);
  if (merged.status !== DEFAULT_FILTERS.status) params.set("status", merged.status);
  if (merged.customerId) params.set("customer", merged.customerId);
  if (merged.range) params.set("range", merged.range);
  if (merged.from) params.set("from", merged.from);
  if (merged.to) params.set("to", merged.to);
  if (merged.sort !== DEFAULT_FILTERS.sort) params.set("sort", merged.sort);
  if (merged.dir !== DEFAULT_FILTERS.dir) params.set("dir", merged.dir);
  if (!merged.unpaidFirst) params.set("unpaidFirst", "0");
  if (merged.page > 1) params.set("page", String(merged.page));

  const query = params.toString();
  return query ? `/jobs?${query}` : "/jobs";
}

/**
 * Href for a sortable column header: clicking the active column flips the
 * direction, clicking a new one starts from a sensible default.
 */
export function sortHref(filters: JobFilters, key: JobFilters["sort"]): string {
  const isActive = filters.sort === key;
  const nextDir = isActive
    ? filters.dir === "asc"
      ? "desc"
      : "asc"
    : key === "customer"
      ? "asc"
      : "desc";

  return jobsHref(filters, { sort: key, dir: nextDir, page: 1 });
}
