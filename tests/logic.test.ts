import test from "node:test";
import assert from "node:assert/strict";

import {
  addMonths,
  daysBetween,
  endOfMonth,
  endOfWeek,
  formatDate,
  isValidISO,
  periodKey,
  periodLabel,
  presetRange,
  startOfMonth,
  startOfWeek,
} from "@/lib/dates";
import {
  agingBuckets,
  customerBalances,
  groupByPeriod,
  sortJobs,
  summarize,
} from "@/lib/stats";
import { parseHoursInput, parseMoneyInput } from "@/lib/parse";
import { hoursNumber, initials, money, plural, rateLabel } from "@/lib/format";
import { displayName, emailToUsername, usernameToEmail } from "@/lib/username";
import type { JobWithCustomer } from "@/lib/types";

/** Minimal job builder — only the fields a given test cares about. */
function job(o: {
  id?: string;
  cid?: string;
  name?: string;
  date: string;
  hours?: number;
  amount?: number;
  paid?: boolean;
}): JobWithCustomer {
  const cid = o.cid ?? "c1";
  return {
    id: o.id ?? Math.random().toString(36).slice(2),
    user_id: "u1",
    customer_id: cid,
    job_date: o.date,
    hours: o.hours ?? 0,
    amount: o.amount ?? 0,
    paid: o.paid ?? false,
    paid_date: o.paid ? o.date : null,
    address: null,
    description: null,
    created_at: `${o.date}T12:00:00Z`,
    updated_at: `${o.date}T12:00:00Z`,
    customer: { id: cid, name: o.name ?? "Alpha", phone: null, email: null },
  };
}

test("hours accept every format the form advertises", () => {
  assert.equal(parseHoursInput("7.5"), 7.5);
  assert.equal(parseHoursInput("7:30"), 7.5);
  assert.equal(parseHoursInput("7h 30m"), 7.5);
  assert.equal(parseHoursInput("7 hr 30 min"), 7.5);
  assert.equal(parseHoursInput("45m"), 0.75);
  assert.equal(parseHoursInput("8"), 8);
  assert.equal(parseHoursInput(""), 0);
  assert.equal(parseHoursInput("abc"), null);
  assert.equal(parseHoursInput("7:99"), null, "minutes above 59 are not a time");
});

test("money accepts what people actually type", () => {
  assert.equal(parseMoneyInput("$1,250.00"), 1250);
  assert.equal(parseMoneyInput("450"), 450);
  assert.equal(parseMoneyInput(""), 0);
  assert.equal(parseMoneyInput("ten bucks"), null);
});

test("dates stay on the calendar day regardless of timezone", () => {
  assert.equal(startOfWeek("2026-08-20"), "2026-08-17", "weeks start Monday");
  assert.equal(endOfWeek("2026-08-20"), "2026-08-23");
  assert.equal(startOfMonth("2026-08-20"), "2026-08-01");
  assert.equal(endOfMonth("2026-02-10"), "2026-02-28");
  assert.equal(endOfMonth("2024-02-10"), "2024-02-29", "leap year");
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28", "clamps to month end");
  assert.equal(daysBetween("2026-01-01", "2026-03-01"), 59);
  assert.equal(formatDate("2026-08-20"), "Aug 20, 2026");
  assert.equal(isValidISO("2026-02-30"), false);
  assert.equal(isValidISO("2026-02-28"), true);
});

test("period grouping keys and labels", () => {
  assert.equal(periodKey("2026-08-20", "month"), "2026-08");
  assert.equal(periodKey("2026-08-20", "year"), "2026");
  assert.equal(periodLabel("2026-08", "month"), "August 2026");
  assert.equal(periodLabel("2026-08-17", "week"), "Aug 17 – 23, 2026");
});

test("named date ranges resolve", () => {
  assert.deepEqual(presetRange("this-month", "2026-08-20"), {
    from: "2026-08-01",
    to: "2026-08-31",
  });
  assert.deepEqual(presetRange("last-month", "2026-03-15"), {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.deepEqual(presetRange("last-30", "2026-08-20"), {
    from: "2026-07-22",
    to: "2026-08-20",
  });
  assert.equal(presetRange("nonsense", "2026-08-20"), null);
});

test("totals, averages and what is still owed", () => {
  const t = summarize([
    job({ date: "2026-08-01", hours: 4, amount: 400, paid: true }),
    job({ date: "2026-08-05", hours: 6, amount: 500 }),
    job({ date: "2026-08-09", hours: 2, amount: 100 }),
  ]);

  assert.equal(t.jobCount, 3);
  assert.equal(t.hours, 12);
  assert.equal(t.billed, 1000);
  assert.equal(t.collected, 400);
  assert.equal(t.outstanding, 600);
  assert.equal(t.unpaidHours, 8);
  assert.equal(t.unpaidCount, 2);
  assert.equal(t.avgHoursPerJob, 4);
  assert.equal(t.avgRate, 83.33, "billed divided by hours");
  assert.equal(summarize([]).avgRate, null, "no hours means no rate");
});

test("unpaid work floats to the top whatever the sort", () => {
  const jobs = [
    job({ id: "a", date: "2026-08-10", paid: true }),
    job({ id: "b", date: "2026-01-02" }),
    job({ id: "c", date: "2026-08-01", paid: true }),
    job({ id: "d", date: "2026-07-01" }),
  ];

  assert.deepEqual(
    sortJobs(jobs, "date", "desc", true).map((j) => j.id),
    ["d", "b", "a", "c"],
    "unpaid first, then newest",
  );
  assert.deepEqual(
    sortJobs(jobs, "date", "desc", false).map((j) => j.id),
    ["a", "c", "d", "b"],
    "straight chronological when switched off",
  );
});

test("sorting by customer name ignores case", () => {
  const jobs = [
    job({ id: "a", date: "2026-08-10", name: "zeta", cid: "z" }),
    job({ id: "b", date: "2026-08-11", name: "Alpha", cid: "a" }),
    job({ id: "c", date: "2026-08-12", name: "beta", cid: "b" }),
  ];
  assert.deepEqual(
    sortJobs(jobs, "customer", "asc", false).map((j) => j.customer!.name),
    ["Alpha", "beta", "zeta"],
  );
});

test("customers rank by who owes the most", () => {
  const balances = customerBalances([
    job({ id: "1", cid: "a", name: "Alpha", date: "2026-05-01", amount: 100 }),
    job({ id: "2", cid: "b", name: "Bravo", date: "2026-01-01", amount: 900 }),
    job({ id: "3", cid: "b", name: "Bravo", date: "2026-06-01", amount: 50, paid: true }),
    job({ id: "4", cid: "c", name: "Char", date: "2026-06-01", amount: 20, paid: true }),
  ]);

  assert.deepEqual(balances.map((b) => b.name), ["Bravo", "Alpha", "Char"]);
  assert.equal(balances[0].totals.outstanding, 900);
  assert.equal(balances[0].totals.billed, 950, "paid work still counts as billed");
  assert.equal(balances[0].oldestUnpaidDate, "2026-01-01");
  assert.equal(balances[2].oldestUnpaidDate, null, "settled customers have no age");
});

test("debt is aged into the right buckets", () => {
  assert.deepEqual(
    agingBuckets(
      [
        job({ date: "2026-08-15", amount: 10 }), // 5 days
        job({ date: "2026-07-10", amount: 20 }), // 41 days
        job({ date: "2026-06-15", amount: 30 }), // 66 days
        job({ date: "2026-01-01", amount: 40 }), // 231 days
        job({ date: "2026-01-01", amount: 99, paid: true }),
      ],
      "2026-08-20",
    ),
    { current: 10, days30: 20, days60: 30, days90plus: 40 },
  );
});

test("reports bucket by week, month and year", () => {
  const jobs = [
    job({ date: "2026-08-17", amount: 100, hours: 2 }),
    job({ date: "2026-08-20", amount: 200, hours: 3 }),
    job({ date: "2026-07-04", amount: 300, hours: 5, paid: true }),
    job({ date: "2025-12-31", amount: 400, hours: 1 }),
  ];

  const months = groupByPeriod(jobs, "month");
  assert.deepEqual(months.map((b) => b.key), ["2026-08", "2026-07", "2025-12"]);
  assert.equal(months[0].totals.billed, 300);
  assert.equal(months[0].totals.hours, 5);

  const weeks = groupByPeriod(jobs, "week");
  assert.equal(weeks[0].key, "2026-08-17");
  assert.equal(weeks[0].jobs.length, 2);

  const years = groupByPeriod(jobs, "year");
  assert.deepEqual(years.map((b) => b.key), ["2026", "2025"]);
  assert.equal(years[0].totals.collected, 300);
});

test("display formatting", () => {
  assert.equal(money(1250.5), "$1,250.50");
  assert.equal(hoursNumber(7.5), "7.50");
  assert.equal(hoursNumber(8), "8");
  assert.equal(rateLabel(450, 6), "$75.00/hr");
  assert.equal(rateLabel(450, 0), "—", "no hours means no rate to show");
  assert.equal(plural(1, "job"), "1 job");
  assert.equal(plural(2, "job"), "2 jobs");
  assert.equal(initials("Dave Miller"), "DM");
  assert.equal(initials("Halvorsen & Sons"), "HS", "punctuation is not an initial");
});

test("usernames map to the auth identifier and back", () => {
  assert.equal(usernameToEmail("Casey"), "casey@worklogtracker.app");
  assert.equal(usernameToEmail("  CASEY  "), "casey@worklogtracker.app");
  assert.equal(
    usernameToEmail("someone@real.example"),
    "someone@real.example",
    "a real address passes straight through",
  );
  assert.equal(
    emailToUsername("casey@worklogtracker.app"),
    "casey",
    "returned as stored, not capitalised",
  );
  assert.equal(
    emailToUsername("rg6830303@worklogtracker.app"),
    "rg6830303",
    "a username that is not a name must not be mangled",
  );
  assert.equal(
    emailToUsername("someone@real.example"),
    "someone@real.example",
    "outside the mapped domain, show the address",
  );
  assert.equal(emailToUsername(null), "");

  // Metadata carries the original casing and wins over the lowercased email.
  assert.equal(
    displayName({
      email: "casey@worklogtracker.app",
      user_metadata: { username: "Casey" },
    }),
    "Casey",
  );
  assert.equal(
    displayName({ email: "rg6830303@worklogtracker.app", user_metadata: {} }),
    "rg6830303",
    "falls back to the email local part",
  );
});
