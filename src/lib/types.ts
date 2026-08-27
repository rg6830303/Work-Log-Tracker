/** Row shapes for the tables defined in supabase/schema.sql. */

import type { ExpenseCategory } from "@/lib/tax";

/**
 * The category list lives in `@/lib/tax` alongside the Schedule C mapping,
 * so there is exactly one place to add a category. Re-exported here so the
 * rest of the app can keep importing its types from one module.
 */
export type { ExpenseCategory };

export type Customer = {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  /** Pinned customers are never touched by the auto-delete sweep. */
  pinned: boolean;
  /** Set when the customer is in the Trash. Null means live. */
  deleted_at: string | null;
  /** Per-customer auto-delete override; null follows the account default. */
  auto_delete: RetentionPeriod | null;
  created_at: string;
  updated_at: string;
};

export type Job = {
  id: string;
  user_id: string;
  customer_id: string;
  /** Calendar date, `YYYY-MM-DD`. Never a timestamp — no timezone drift. */
  job_date: string;
  hours: number;
  amount: number;
  paid: boolean;
  paid_date: string | null;
  address: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
};

/** A job with its customer joined in — what every list view renders. */
export type JobWithCustomer = Job & {
  customer: Pick<Customer, "id" | "name" | "phone" | "email"> | null;
};

/** How long a customer may sit idle before the sweep archives them. */
export type RetentionPeriod = "never" | "week" | "month" | "year";

export type Expense = {
  id: string;
  user_id: string;
  job_id: string | null;
  customer_id: string | null;
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  vendor: string | null;
  notes: string | null;
  /** Bought for a customer and expected back from them. */
  billable: boolean;
  reimbursed: boolean;
  /** Business-use share, 0–100. Meals default to 50. */
  deductible_pct: number;
  /** Only set for `mileage`; `amount` still carries the dollar figure. */
  miles: number | null;
  created_at: string;
  updated_at: string;
};

export type ExpenseWithLinks = Expense & {
  customer: Pick<Customer, "id" | "name"> | null;
  job: Pick<Job, "id" | "job_date" | "description"> | null;
};

export type Media = {
  id: string;
  user_id: string;
  job_id: string | null;
  expense_id: string | null;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  caption: string | null;
  created_at: string;
};

/** A photo with a short-lived signed URL attached for rendering. */
export type MediaWithUrl = Media & { url: string | null };

export type UserSettings = {
  user_id: string;
  require_address: boolean;
  require_description: boolean;
  require_hours: boolean;
  require_amount: boolean;
  customer_retention: RetentionPeriod;
  trash_grace_days: number;
  default_hourly_rate: number | null;
  mileage_rate: number;
  last_sweep_at: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * What the app works with. Every screen reads settings through
 * `getSettings()`, which falls back to these defaults when the row does
 * not exist yet — so an account that has never opened Settings behaves
 * exactly like one that saved the defaults.
 */
export type Settings = Omit<
  UserSettings,
  "user_id" | "created_at" | "updated_at" | "last_sweep_at"
> & { last_sweep_at: string | null };

export const DEFAULT_SETTINGS: Settings = {
  require_address: false,
  require_description: false,
  require_hours: false,
  require_amount: false,
  customer_retention: "never",
  trash_grace_days: 30,
  default_hourly_rate: null,
  mileage_rate: 0.7,
  last_sweep_at: null,
};

/**
 * Insert / Update shapes. Written out as plain object types rather than
 * intersections: postgrest-js requires each one to satisfy
 * `Record<string, unknown>`, and TypeScript only grants that implicitly to
 * object type aliases.
 */
export type CustomerInsert = {
  id?: string;
  user_id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  pinned?: boolean;
  deleted_at?: string | null;
  auto_delete?: RetentionPeriod | null;
  created_at?: string;
  updated_at?: string;
};

export type CustomerUpdate = {
  name?: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  pinned?: boolean;
  deleted_at?: string | null;
  auto_delete?: RetentionPeriod | null;
  updated_at?: string;
};

export type JobInsert = {
  id?: string;
  user_id: string;
  customer_id: string;
  job_date?: string;
  hours?: number;
  amount?: number;
  paid?: boolean;
  paid_date?: string | null;
  address?: string | null;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type JobUpdate = {
  customer_id?: string;
  job_date?: string;
  hours?: number;
  amount?: number;
  paid?: boolean;
  paid_date?: string | null;
  address?: string | null;
  description?: string | null;
  updated_at?: string;
};

export type ExpenseInsert = {
  id?: string;
  user_id: string;
  job_id?: string | null;
  customer_id?: string | null;
  expense_date?: string;
  category?: ExpenseCategory;
  amount?: number;
  vendor?: string | null;
  notes?: string | null;
  billable?: boolean;
  reimbursed?: boolean;
  deductible_pct?: number;
  miles?: number | null;
  created_at?: string;
  updated_at?: string;
};

export type ExpenseUpdate = {
  job_id?: string | null;
  customer_id?: string | null;
  expense_date?: string;
  category?: ExpenseCategory;
  amount?: number;
  vendor?: string | null;
  notes?: string | null;
  billable?: boolean;
  reimbursed?: boolean;
  deductible_pct?: number;
  miles?: number | null;
  updated_at?: string;
};

export type MediaInsert = {
  id?: string;
  user_id: string;
  job_id?: string | null;
  expense_id?: string | null;
  storage_path: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  caption?: string | null;
  created_at?: string;
};

export type MediaUpdate = {
  caption?: string | null;
};

export type UserSettingsInsert = {
  user_id: string;
  require_address?: boolean;
  require_description?: boolean;
  require_hours?: boolean;
  require_amount?: boolean;
  customer_retention?: RetentionPeriod;
  trash_grace_days?: number;
  default_hourly_rate?: number | null;
  mileage_rate?: number;
  last_sweep_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type UserSettingsUpdate = Omit<UserSettingsInsert, "user_id">;

export type Database = {
  public: {
    Tables: {
      customers: {
        Row: Customer;
        Insert: CustomerInsert;
        Update: CustomerUpdate;
        Relationships: [];
      };
      jobs: {
        Row: Job;
        Insert: JobInsert;
        Update: JobUpdate;
        Relationships: [];
      };
      expenses: {
        Row: Expense;
        Insert: ExpenseInsert;
        Update: ExpenseUpdate;
        Relationships: [];
      };
      media: {
        Row: Media;
        Insert: MediaInsert;
        Update: MediaUpdate;
        Relationships: [];
      };
      user_settings: {
        Row: UserSettings;
        Insert: UserSettingsInsert;
        Update: UserSettingsUpdate;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      sweep_customers: {
        Args: Record<string, never>;
        Returns: number;
      };
      customers_due_for_archive: {
        Args: { p_user_id: string };
        Returns: {
          id: string;
          name: string;
          last_activity: string;
          job_count: number;
          outstanding: number;
        }[];
      };
      is_app_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      admin_list_users: {
        Args: Record<string, never>;
        Returns: AdminAccount[];
      };
      admin_create_user: {
        Args: { p_username: string; p_password: string };
        Returns: string;
      };
      admin_set_password: {
        Args: { p_user_id: string; p_password: string };
        Returns: undefined;
      };
      admin_set_username: {
        Args: { p_user_id: string; p_username: string };
        Returns: undefined;
      };
      admin_delete_user: {
        Args: { p_user_id: string };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

/**
 * One row of the admin console's account list.
 *
 * The counts are what turn "delete this account" from a guess into a
 * decision: every one of those rows goes with it, because all of them hang
 * off `auth.users` with ON DELETE CASCADE.
 */
export type AdminAccount = {
  id: string;
  username: string;
  email: string;
  is_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  job_count: number;
  customer_count: number;
  expense_count: number;
};

export type PaidFilter = "all" | "unpaid" | "paid";
export type SortKey = "date" | "customer" | "amount" | "hours" | "created";
export type SortDir = "asc" | "desc";
export type PeriodKey = "week" | "month" | "year";

export type JobFilters = {
  q: string;
  status: PaidFilter;
  customerId: string | null;
  /** Named date range such as `this-month`; resolved into from/to. */
  range: string | null;
  from: string | null;
  to: string | null;
  sort: SortKey;
  dir: SortDir;
  unpaidFirst: boolean;
  page: number;
};

export type ExpenseFilters = {
  q: string;
  category: ExpenseCategory | "all";
  customerId: string | null;
  range: string | null;
  from: string | null;
  to: string | null;
  page: number;
};
