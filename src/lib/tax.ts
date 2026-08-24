/**
 * Expense categories, and where each one lands on a US Schedule C — the
 * form a sole trader files alongside their personal return.
 *
 * This is bookkeeping, not tax advice. The point is that when you sit down
 * with an accountant in March, the totals are already grouped the way the
 * form asks for them instead of being a shoebox of receipts. What you can
 * actually claim, and for how much, is a question for whoever does your
 * taxes.
 *
 * No imports from `@/lib/types` on purpose: `ExpenseCategory` is defined
 * here and re-exported there, so the category list has exactly one home.
 */

export type ExpenseGroup = "On the job" | "Vehicle" | "Running the business";

export type ExpenseCategoryDef = {
  key: string;
  label: string;
  group: ExpenseGroup;
  /** Schedule C line number. */
  line: string;
  /** What that line is called on the form. */
  lineLabel: string;
  /** Default business-use share for a new entry of this kind. */
  deductiblePercent: number;
  /** Plain-language example, shown under the picker. */
  hint: string;
};

export const EXPENSE_CATEGORIES = [
  // ---- On the job ---------------------------------------------------
  {
    key: "materials",
    label: "Job materials",
    group: "On the job",
    line: "36",
    lineLabel: "Purchases",
    deductiblePercent: 100,
    hint: "Pipe, fittings, lumber, wire — the stuff that stays at the job",
  },
  {
    key: "supplies",
    label: "Shop supplies",
    group: "On the job",
    line: "22",
    lineLabel: "Supplies",
    deductiblePercent: 100,
    hint: "Blades, tape, sealant, fixings — used up as you work",
  },
  {
    key: "tools",
    label: "Tools",
    group: "On the job",
    line: "22",
    lineLabel: "Supplies",
    deductiblePercent: 100,
    hint: "A new drill, a set of wrenches. Expensive ones may be depreciated instead",
  },
  {
    key: "equipment_rental",
    label: "Equipment rental",
    group: "On the job",
    line: "20a",
    lineLabel: "Rent or lease — machinery",
    deductiblePercent: 100,
    hint: "A day on a mini excavator, a scaffold tower",
  },
  {
    key: "disposal",
    label: "Dump & disposal",
    group: "On the job",
    line: "27a",
    lineLabel: "Other expenses",
    deductiblePercent: 100,
    hint: "Tip fees, skip hire, hauling off the old fixtures",
  },
  {
    key: "subcontractor",
    label: "Subcontractor",
    group: "On the job",
    line: "11",
    lineLabel: "Contract labour",
    deductiblePercent: 100,
    hint: "A second pair of hands you paid for the day. Over $600 in a year usually needs a 1099",
  },
  {
    key: "safety",
    label: "Safety gear",
    group: "On the job",
    line: "27a",
    lineLabel: "Other expenses",
    deductiblePercent: 100,
    hint: "Boots, gloves, hard hat, eye protection",
  },
  {
    key: "repairs",
    label: "Tool repairs",
    group: "On the job",
    line: "21",
    lineLabel: "Repairs and maintenance",
    deductiblePercent: 100,
    hint: "Getting the compressor serviced, a saw re-blading",
  },

  // ---- Vehicle ------------------------------------------------------
  {
    key: "mileage",
    label: "Mileage",
    group: "Vehicle",
    line: "9",
    lineLabel: "Car and truck expenses",
    deductiblePercent: 100,
    hint: "Business miles at the standard rate. Covers fuel and wear — do not also log gas",
  },
  {
    key: "vehicle",
    label: "Gas & vehicle costs",
    group: "Vehicle",
    line: "9",
    lineLabel: "Car and truck expenses",
    deductiblePercent: 100,
    hint: "Fuel, oil, tyres, repairs on the truck. Use this OR mileage, not both",
  },
  {
    key: "travel",
    label: "Travel & lodging",
    group: "Vehicle",
    line: "24a",
    lineLabel: "Travel",
    deductiblePercent: 100,
    hint: "A motel on an out-of-town job",
  },
  {
    key: "meals",
    label: "Meals",
    group: "Vehicle",
    line: "24b",
    lineLabel: "Deductible meals",
    deductiblePercent: 50,
    hint: "A meal while working away. Usually only half counts",
  },

  // ---- Running the business ------------------------------------------
  {
    key: "insurance",
    label: "Business insurance",
    group: "Running the business",
    line: "15",
    lineLabel: "Insurance",
    deductiblePercent: 100,
    hint: "Liability cover, tool cover. Not your health plan — that goes elsewhere",
  },
  {
    key: "licenses",
    label: "Licences & permits",
    group: "Running the business",
    line: "23",
    lineLabel: "Taxes and licences",
    deductiblePercent: 100,
    hint: "Trade licence renewal, a pull permit",
  },
  {
    key: "rent",
    label: "Shop or yard rent",
    group: "Running the business",
    line: "20b",
    lineLabel: "Rent — other property",
    deductiblePercent: 100,
    hint: "A lock-up, a yard, storage",
  },
  {
    key: "utilities",
    label: "Shop utilities",
    group: "Running the business",
    line: "25",
    lineLabel: "Utilities",
    deductiblePercent: 100,
    hint: "Power and water at the shop",
  },
  {
    key: "phone",
    label: "Phone & internet",
    group: "Running the business",
    line: "25",
    lineLabel: "Utilities",
    deductiblePercent: 100,
    hint: "The work share of your phone bill — set the percentage below",
  },
  {
    key: "software",
    label: "Software & apps",
    group: "Running the business",
    line: "18",
    lineLabel: "Office expense",
    deductiblePercent: 100,
    hint: "Invoicing apps, cloud storage, a subscription",
  },
  {
    key: "office",
    label: "Office & admin",
    group: "Running the business",
    line: "18",
    lineLabel: "Office expense",
    deductiblePercent: 100,
    hint: "Paper, printer ink, postage",
  },
  {
    key: "advertising",
    label: "Advertising",
    group: "Running the business",
    line: "8",
    lineLabel: "Advertising",
    deductiblePercent: 100,
    hint: "Truck lettering, flyers, a listing",
  },
  {
    key: "professional",
    label: "Legal & accounting",
    group: "Running the business",
    line: "17",
    lineLabel: "Legal and professional services",
    deductiblePercent: 100,
    hint: "What the accountant charges, a contract reviewed",
  },
  {
    key: "training",
    label: "Training & certification",
    group: "Running the business",
    line: "27a",
    lineLabel: "Other expenses",
    deductiblePercent: 100,
    hint: "A ticket renewal, a course to keep the licence current",
  },
  {
    key: "bank_fees",
    label: "Bank & card fees",
    group: "Running the business",
    line: "27a",
    lineLabel: "Other expenses",
    deductiblePercent: 100,
    hint: "Card processing fees, business account charges",
  },
  {
    key: "other",
    label: "Other",
    group: "Running the business",
    line: "27a",
    lineLabel: "Other expenses",
    deductiblePercent: 100,
    hint: "Anything that does not fit above",
  },
] as const satisfies readonly ExpenseCategoryDef[];

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["key"];

export const EXPENSE_CATEGORY_KEYS: readonly ExpenseCategory[] =
  EXPENSE_CATEGORIES.map((c) => c.key);

export const EXPENSE_GROUPS: ExpenseGroup[] = [
  "On the job",
  "Vehicle",
  "Running the business",
];

const BY_KEY = new Map<string, ExpenseCategoryDef>(
  EXPENSE_CATEGORIES.map((c) => [c.key, c]),
);

export function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return typeof value === "string" && BY_KEY.has(value);
}

/** Never throws: an unknown key falls back to "Other". */
export function categoryDef(key: string): ExpenseCategoryDef {
  return BY_KEY.get(key) ?? BY_KEY.get("other")!;
}

export function categoryLabel(key: string): string {
  return categoryDef(key).label;
}

/** Categories in a group, for the grouped <optgroup> picker. */
export function categoriesInGroup(group: ExpenseGroup): ExpenseCategoryDef[] {
  return EXPENSE_CATEGORIES.filter((c) => c.group === group);
}

/* =====================================================================
 * Vehicle
 * ===================================================================== */

/**
 * The IRS lets you claim a vehicle one of two ways, and you pick one and
 * stick with it for the year:
 *
 *   Standard mileage — count business miles, multiply by a set rate. The
 *     rate already covers fuel, wear and repairs.
 *   Actual expenses — add up what the truck really cost and claim the
 *     business share.
 *
 * Logging miles AND gas for the same driving counts it twice. The Taxes
 * screen warns when it sees both in one year.
 */
export const MILEAGE_RATES: Record<number, number> = {
  2022: 0.625,
  2023: 0.655,
  2024: 0.67,
  2025: 0.7,
};

export const LATEST_KNOWN_MILEAGE_YEAR = 2025;

/**
 * The rate for a year. `exact` is false when the year is not in the table
 * yet, so the screen can say the figure is carried forward rather than
 * quietly presenting a guess as fact.
 */
export function mileageRateFor(year: number): { rate: number; exact: boolean } {
  const known = MILEAGE_RATES[year];
  if (known !== undefined) return { rate: known, exact: true };
  return { rate: MILEAGE_RATES[LATEST_KNOWN_MILEAGE_YEAR]!, exact: false };
}

/** Dollar value of a mileage entry. */
export function mileageAmount(miles: number, ratePerMile: number): number {
  return round2((Number(miles) || 0) * (Number(ratePerMile) || 0));
}

/* =====================================================================
 * A rough set-aside figure
 * ---------------------------------------------------------------------
 * Not a tax return, and not advice. It answers one practical question a
 * self-employed tradesperson asks all year: "roughly how much of this
 * should I not spend?" Self-employment tax alone is 15.3% of net profit,
 * and income tax sits on top, which is why a quarter to a third is the
 * usual rule of thumb.
 * ===================================================================== */

export const SS_WAGE_BASE: Record<number, number> = {
  2023: 160_200,
  2024: 168_600,
  2025: 176_100,
};

export const LATEST_KNOWN_WAGE_BASE_YEAR = 2025;

/**
 * Self-employment tax on a net profit: 15.3% of 92.35% of profit, with the
 * Social Security half capped at the annual wage base.
 */
export function estimateSelfEmploymentTax(
  netProfit: number,
  year: number,
): number {
  if (netProfit <= 0) return 0;
  const base = SS_WAGE_BASE[year] ?? SS_WAGE_BASE[LATEST_KNOWN_WAGE_BASE_YEAR]!;
  const earnings = netProfit * 0.9235;
  const socialSecurity = Math.min(earnings, base) * 0.124;
  const medicare = earnings * 0.029;
  return round2(socialSecurity + medicare);
}

/** The common rule-of-thumb share of profit to hold back. */
export const SET_ASIDE_RATE = 0.3;

export const QUARTERLY_DUE_LABELS = [
  "April 15",
  "June 15",
  "September 15",
  "January 15 (next year)",
] as const;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
