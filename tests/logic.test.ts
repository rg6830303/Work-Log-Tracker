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
  expensesByCategory,
  expensesForJob,
  groupByPeriod,
  groupExpensesByPeriod,
  profit,
  sortJobs,
  summarize,
  summarizeExpenses,
} from "@/lib/stats";
import {
  EXPENSE_CATEGORY_KEYS,
  categoryDef,
  estimateSelfEmploymentTax,
  isExpenseCategory,
  mileageAmount,
  mileageRateFor,
} from "@/lib/tax";
import { parseHoursInput, parseMoneyInput } from "@/lib/parse";
import { hoursNumber, initials, money, plural, rateLabel } from "@/lib/format";
import {
  displayName,
  emailToUsername,
  isValidUsername,
  usernameToEmail,
} from "@/lib/username";
import {
  PASSWORD_LENGTH,
  generatePassword,
  passwordFromBytes,
} from "@/lib/password";
import type {
  ExpenseCategory,
  ExpenseWithLinks,
  JobWithCustomer,
} from "@/lib/types";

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

/* =====================================================================
 * Expenses, profit and the tax figures
 * ===================================================================== */

/** Minimal expense builder — only the fields a given test cares about. */
function expense(o: {
  date?: string;
  category?: ExpenseCategory;
  amount?: number;
  pct?: number;
  billable?: boolean;
  reimbursed?: boolean;
  miles?: number | null;
  jobId?: string | null;
}): ExpenseWithLinks {
  return {
    id: Math.random().toString(36).slice(2),
    user_id: "u1",
    job_id: o.jobId ?? null,
    customer_id: null,
    expense_date: o.date ?? "2026-08-01",
    category: o.category ?? "materials",
    amount: o.amount ?? 0,
    vendor: null,
    notes: null,
    billable: o.billable ?? false,
    reimbursed: o.reimbursed ?? false,
    deductible_pct: o.pct ?? 100,
    miles: o.miles ?? null,
    created_at: `${o.date ?? "2026-08-01"}T12:00:00Z`,
    updated_at: `${o.date ?? "2026-08-01"}T12:00:00Z`,
    customer: null,
    job: null,
  };
}

test("expense totals separate what was spent from what counts as business", () => {
  const t = summarizeExpenses([
    expense({ amount: 100 }),
    expense({ amount: 80, category: "meals", pct: 50 }),
    expense({ amount: 60, billable: true }),
    expense({ amount: 40, billable: true, reimbursed: true }),
  ]);

  assert.equal(t.count, 4);
  assert.equal(t.spent, 280, "everything you laid out");
  assert.equal(t.deductible, 240, "the meal only counts half");
  assert.equal(
    t.awaitingReimbursement,
    60,
    "only the billable one that has not been paid back",
  );
  assert.equal(summarizeExpenses([]).spent, 0);
});

test("mileage is stored as money so every total can just add it up", () => {
  assert.equal(mileageAmount(100, 0.7), 70);
  assert.equal(mileageAmount(42, 0.655), 27.51);
  assert.equal(mileageAmount(0, 0.7), 0);

  const t = summarizeExpenses([
    expense({ category: "mileage", amount: 70, miles: 100 }),
    expense({ category: "materials", amount: 30 }),
  ]);
  assert.equal(t.spent, 100, "mileage is not special-cased in the totals");
  assert.equal(t.miles, 100);
});

test("mileage rates are per year, and say when they are carried forward", () => {
  assert.deepEqual(mileageRateFor(2024), { rate: 0.67, exact: true });
  assert.deepEqual(mileageRateFor(2025), { rate: 0.7, exact: true });
  assert.equal(
    mileageRateFor(2031).exact,
    false,
    "a year the app has no rate for is flagged, not silently guessed",
  );
});

test("profit is collected minus spend, never billed minus spend by accident", () => {
  const income = summarize([
    job({ date: "2026-08-01", amount: 1000, hours: 10, paid: true }),
    job({ date: "2026-08-02", amount: 500, hours: 5 }),
  ]);
  const spend = summarizeExpenses([expense({ amount: 400 })]);
  const p = profit(income, spend);

  assert.equal(p.collected, 1000);
  assert.equal(p.billed, 1500);
  assert.equal(p.spent, 400);
  assert.equal(p.net, 600, "money in the pocket, not money invoiced");
  assert.equal(p.netIfAllPaid, 1100, "what it becomes once they pay up");
  assert.equal(p.margin, 60);
  assert.equal(profit(summarize([]), summarizeExpenses([])).margin, null);
});

test("expenses group by category, biggest first, empties dropped", () => {
  const rows = expensesByCategory([
    expense({ category: "materials", amount: 100 }),
    expense({ category: "materials", amount: 50 }),
    expense({ category: "tools", amount: 400 }),
    expense({ category: "meals", amount: 20, pct: 50 }),
  ]);

  assert.deepEqual(
    rows.map((r) => r.key),
    ["tools", "materials", "meals"],
    "ordered by spend, and the eleven untouched categories are absent",
  );
  assert.equal(rows[1].totals.spent, 150, "materials are summed together");
  assert.equal(rows[2].totals.deductible, 10, "the meal is halved");
  assert.match(rows[0].scheduleC, /^Line 22 —/, "carries its Schedule C line");
  assert.deepEqual(expensesByCategory([]), []);
});

test("expenses attach to one job for per-job profit", () => {
  const rows = [
    expense({ amount: 100, jobId: "j1" }),
    expense({ amount: 40, jobId: "j2" }),
    expense({ amount: 25, jobId: null }),
  ];
  assert.equal(expensesForJob(rows, "j1").spent, 100);
  assert.equal(expensesForJob(rows, "j2").spent, 40);
  assert.equal(expensesForJob(rows, "nope").spent, 0, "overhead is not charged to a job");
});

test("expenses bucket by period like jobs do", () => {
  const months = groupExpensesByPeriod(
    [
      expense({ date: "2026-08-20", amount: 100 }),
      expense({ date: "2026-08-02", amount: 50 }),
      expense({ date: "2026-07-04", amount: 30 }),
    ],
    "month",
  );
  assert.deepEqual(months.map((b) => b.key), ["2026-08", "2026-07"]);
  assert.equal(months[0].totals.spent, 150);
});

test("every category maps to a real Schedule C line", () => {
  for (const key of EXPENSE_CATEGORY_KEYS) {
    const def = categoryDef(key);
    assert.ok(def.line.length > 0, `${key} has no line`);
    assert.ok(def.lineLabel.length > 0, `${key} has no line label`);
    assert.ok(def.hint.length > 10, `${key} needs a plain-language hint`);
    assert.ok(
      def.deductiblePercent >= 0 && def.deductiblePercent <= 100,
      `${key} has a nonsense percentage`,
    );
  }
  assert.equal(categoryDef("meals").deductiblePercent, 50);
  assert.equal(
    categoryDef("not-a-category").key,
    "other",
    "an unknown key falls back rather than throwing",
  );
  assert.equal(isExpenseCategory("tools"), true);
  assert.equal(isExpenseCategory("nonsense"), false);
});

test("self-employment tax estimate follows the 92.35% / 15.3% shape", () => {
  // 50,000 x 0.9235 = 46,175; x 0.153 = 7,064.78
  assert.equal(estimateSelfEmploymentTax(50_000, 2025), 7064.78);
  assert.equal(estimateSelfEmploymentTax(0, 2025), 0);
  assert.equal(estimateSelfEmploymentTax(-500, 2025), 0, "a loss owes nothing");

  // Above the wage base only the Medicare half keeps growing.
  const atBase = estimateSelfEmploymentTax(200_000, 2025);
  const wayAbove = estimateSelfEmploymentTax(400_000, 2025);
  assert.ok(
    wayAbove < atBase * 2,
    "Social Security is capped, so the tax must not simply double",
  );
});

test("generated passwords avoid characters that get misread aloud", () => {
  // Every byte value, so the mapping is exercised across the whole range
  // rather than wherever chance happens to land.
  const everyByte = new Uint8Array(256).map((_, index) => index);
  const mapped = passwordFromBytes(everyByte, 256);

  for (const ambiguous of ["l", "I", "O", "0", "1"]) {
    assert.ok(
      !mapped.includes(ambiguous),
      `"${ambiguous}" is too easy to misread to appear in a password`,
    );
  }
  assert.match(mapped, /^[A-Za-z2-9]+$/, "no symbols, so it pastes anywhere");
});

test("password generation rejects biased bytes rather than folding them in", () => {
  // 57 letters, so 228 is the largest exact multiple of the alphabet that
  // fits in a byte. Bytes at or above it must be discarded, not wrapped —
  // wrapping would make the first 28 letters likelier than the rest.
  const high = new Uint8Array([228, 240, 255]);
  assert.equal(passwordFromBytes(high, 8), "", "biased bytes are discarded");

  const mixed = new Uint8Array([0, 255, 1, 250, 2]);
  assert.equal(
    passwordFromBytes(mixed, 8).length,
    3,
    "only the usable bytes contribute",
  );
});

test("generatePassword returns the full requested length every time", () => {
  for (let i = 0; i < 50; i += 1) {
    assert.equal(generatePassword().length, PASSWORD_LENGTH);
    assert.equal(generatePassword(24).length, 24);
  }

  assert.notEqual(
    generatePassword(),
    generatePassword(),
    "two draws in a row must not match",
  );
});

test("usernames the admin console accepts are the ones the database accepts", () => {
  // The regex here and the one in schema.sql's admin_username_email() have
  // to agree, or the form accepts a name the database then rejects.
  for (const good of ["dave", "Dave", "d.ave", "d-ave", "d_ave", "a1"]) {
    assert.equal(isValidUsername(good), true, `${good} should be allowed`);
  }
  for (const bad of ["a", "has space", "wat!", ""]) {
    assert.equal(isValidUsername(bad), false, `${bad} should be refused`);
  }

  // A new account's username becomes its sign-in address, so the mapping
  // has to be the same one the login form uses.
  assert.equal(usernameToEmail("Dave"), "dave@worklogtracker.app");
});
