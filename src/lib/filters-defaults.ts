import type { JobFilters } from "@/lib/types";

/**
 * Baseline filter state. Lives apart from the query layer so client
 * components can import it without pulling in `server-only`.
 */
export const DEFAULT_FILTERS: JobFilters = {
  q: "",
  status: "all",
  customerId: null,
  range: null,
  from: null,
  to: null,
  sort: "date",
  dir: "desc",
  unpaidFirst: true,
  page: 1,
};
