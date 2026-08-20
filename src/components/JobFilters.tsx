"use client";

import Link from "next/link";
import { useRef } from "react";
import { SearchIcon } from "@/components/icons";
import type { Customer, JobFilters as Filters } from "@/lib/types";

const RANGES = [
  { value: "", label: "All time" },
  { value: "this-week", label: "This week" },
  { value: "last-week", label: "Last week" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "last-30", label: "Last 30 days" },
  { value: "last-90", label: "Last 90 days" },
  { value: "this-year", label: "This year" },
  { value: "last-year", label: "Last year" },
];

const SORTS = [
  { value: "date", label: "Job date" },
  { value: "customer", label: "Customer name" },
  { value: "amount", label: "Amount" },
  { value: "hours", label: "Hours" },
  { value: "created", label: "Date added" },
];

/**
 * The jobs-list filter bar. It is a plain GET form, so it keeps working
 * without JavaScript; the handlers below just save a click by submitting
 * as soon as a control changes.
 */
export function JobFiltersBar({
  filters,
  customers,
  resultCount,
}: {
  filters: Filters;
  customers: Customer[];
  resultCount: number;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  const submit = () => formRef.current?.requestSubmit();

  const hasFilters =
    Boolean(filters.q) ||
    filters.status !== "all" ||
    Boolean(filters.customerId) ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    filters.sort !== "date" ||
    filters.dir !== "desc" ||
    !filters.unpaidFirst;

  return (
    <form
      ref={formRef}
      method="get"
      action="/jobs"
      className="card mb-5 space-y-3 p-4"
    >
      {/* Page resets whenever the filters change. */}
      <input type="hidden" name="page" value="1" />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search customer, address or description"
            className="input pl-9"
            aria-label="Search jobs"
          />
        </div>

        <div className="flex gap-2">
          <select
            name="status"
            defaultValue={filters.status}
            onChange={submit}
            className="input sm:w-36"
            aria-label="Payment status"
          >
            <option value="all">All jobs</option>
            <option value="unpaid">Unpaid only</option>
            <option value="paid">Paid only</option>
          </select>

          <select
            name="customer"
            defaultValue={filters.customerId ?? ""}
            onChange={submit}
            className="input sm:w-44"
            aria-label="Customer"
          >
            <option value="">All customers</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <select
          name="range"
          defaultValue={filters.range ?? ""}
          onChange={(event) => {
            // A named range replaces any hand-typed dates.
            if (event.target.value) {
              if (fromRef.current) fromRef.current.value = "";
              if (toRef.current) toRef.current.value = "";
            }
            submit();
          }}
          className="input"
          aria-label="Date range"
        >
          {RANGES.map((range) => (
            <option key={range.value} value={range.value}>
              {range.label}
            </option>
          ))}
        </select>

        <input
          ref={fromRef}
          type="date"
          name="from"
          defaultValue={filters.range ? "" : (filters.from ?? "")}
          onChange={submit}
          className="input"
          aria-label="From date"
        />
        <input
          ref={toRef}
          type="date"
          name="to"
          defaultValue={filters.range ? "" : (filters.to ?? "")}
          onChange={submit}
          className="input"
          aria-label="To date"
        />

        <select
          name="sort"
          defaultValue={filters.sort}
          onChange={submit}
          className="input"
          aria-label="Sort by"
        >
          {SORTS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              Sort: {sort.label}
            </option>
          ))}
        </select>

        <select
          name="dir"
          defaultValue={filters.dir}
          onChange={submit}
          className="input"
          aria-label="Sort direction"
        >
          <option value="desc">Newest / highest first</option>
          <option value="asc">Oldest / lowest first</option>
        </select>

        <button type="submit" className="btn btn-primary">
          Apply
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          {/* Paired with the checkbox so "off" is transmitted too. */}
          <input type="hidden" name="unpaidFirst" value="0" />
          <input
            type="checkbox"
            name="unpaidFirst"
            value="1"
            defaultChecked={filters.unpaidFirst}
            onChange={submit}
            className="h-4 w-4 rounded"
          />
          Keep unpaid jobs at the top
        </label>

        <div className="flex items-center gap-3">
          <span className="muted text-sm">
            {resultCount} {resultCount === 1 ? "job" : "jobs"} matched
          </span>
          {hasFilters && (
            <Link href="/jobs" className="link text-sm">
              Clear filters
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
