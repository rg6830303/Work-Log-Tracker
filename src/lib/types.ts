/** Row shapes for the two tables defined in supabase/schema.sql. */

export type Customer = {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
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
  created_at?: string;
  updated_at?: string;
};

export type CustomerUpdate = {
  name?: string;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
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
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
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
