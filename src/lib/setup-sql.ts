// GENERATED FILE. Do not edit.
// Produced by supabase/build-setup-all.sh from setup-all.sql.
// Run that script and commit the result after changing any SQL.

/** Schema plus the sign-in account. Contains the initial password. */
export const SETUP_SQL = `-- =====================================================================
-- Work Log Tracker — complete setup, in one paste
-- ---------------------------------------------------------------------
-- GENERATED FILE. Do not edit by hand.
-- Produced by supabase/build-setup-all.sh from:
--   supabase/schema.sql          (tables, indexes, triggers, RLS)
--   supabase/provision-user.sql  (the sign-in account)
--
-- HOW TO USE
--   1. Open your Supabase project
--   2. SQL Editor -> New query
--   3. Paste this entire file
--   4. Run
--
-- Safe to run more than once. Re-running resets the login password to
-- whatever provision-user.sql currently sets, which is how you change it.
-- =====================================================================



-- ####################################################################
-- # 1 of 2 — schema.sql
-- ####################################################################

-- =====================================================================
-- Work Log Tracker — Supabase schema
-- ---------------------------------------------------------------------
-- Run this once in the Supabase SQL Editor (Dashboard -> SQL Editor ->
-- New query -> paste -> Run). It is safe to re-run: every statement is
-- written to be idempotent.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) > 0),
  phone       text,
  email       text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Columns added after the first release. Written as separate statements
-- so an existing database picks them up on a re-run.
alter table public.customers
  add column if not exists pinned boolean not null default false;

-- Soft delete. A row with deleted_at set is in the Trash: hidden from
-- every screen, still on disk, restorable.
alter table public.customers
  add column if not exists deleted_at timestamptz;

-- Per-customer override of the account-wide auto-delete setting.
-- NULL means "follow the account default".
alter table public.customers
  add column if not exists auto_delete text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'customers_auto_delete_check'
  ) then
    alter table public.customers
      add constraint customers_auto_delete_check
      check (auto_delete is null or auto_delete in ('never', 'week', 'month', 'year'));
  end if;
end $$;

-- One customer name per user (case-insensitive), so "Bob Smith" and
-- "bob smith" cannot drift into two separate ledgers.
--
-- Scoped to live rows only: a name sitting in the Trash must not block
-- you from using that name again. The pre-soft-delete index is dropped
-- first so an existing database is migrated rather than left with both.
drop index if exists public.customers_user_name_key;

create unique index if not exists customers_user_name_live_key
  on public.customers (user_id, lower(btrim(name)))
  where deleted_at is null;

create index if not exists customers_user_id_idx
  on public.customers (user_id);

-- The Trash screen and the auto-delete sweep both filter on this.
create index if not exists customers_user_deleted_idx
  on public.customers (user_id, deleted_at);

-- ---------------------------------------------------------------------
-- Jobs (the work log itself)
-- ---------------------------------------------------------------------
create table if not exists public.jobs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  customer_id  uuid not null references public.customers (id) on delete cascade,
  job_date     date not null default current_date,
  hours        numeric(8, 2) not null default 0 check (hours >= 0),
  amount       numeric(12, 2) not null default 0 check (amount >= 0),
  paid         boolean not null default false,
  paid_date    date,
  address      text,
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists jobs_user_date_idx
  on public.jobs (user_id, job_date desc);

create index if not exists jobs_user_paid_idx
  on public.jobs (user_id, paid);

create index if not exists jobs_customer_idx
  on public.jobs (customer_id);

-- Unpaid jobs are the hot path ("who owes me money"), so give them a
-- dedicated partial index.
create index if not exists jobs_user_unpaid_idx
  on public.jobs (user_id, job_date)
  where paid = false;

-- ---------------------------------------------------------------------
-- Account settings — one row per user
-- ---------------------------------------------------------------------
-- The app never depends on this row existing: getSettings() falls back to
-- the same defaults declared here, so an account that has never opened the
-- Settings screen behaves exactly like one that saved the defaults.
create table if not exists public.user_settings (
  user_id              uuid primary key references auth.users (id) on delete cascade,

  -- Which fields the job form insists on. All off by default, so turning
  -- none of them on leaves the app behaving exactly as it did before.
  require_address      boolean not null default false,
  require_description  boolean not null default false,
  require_hours        boolean not null default false,
  require_amount       boolean not null default false,

  -- Auto-delete. 'never' is the default: nothing is ever removed unless
  -- you deliberately turn this on.
  customer_retention   text not null default 'never'
    check (customer_retention in ('never', 'week', 'month', 'year')),

  -- How long an archived customer waits in the Trash before it can be
  -- purged for good.
  trash_grace_days     integer not null default 30
    check (trash_grace_days between 1 and 365),

  -- Optional convenience: fills in the amount from the hours you type.
  default_hourly_rate  numeric(10, 2)
    check (default_hourly_rate is null or default_hourly_rate >= 0),

  -- Cents per mile for the standard-mileage deduction. 2025 IRS rate.
  mileage_rate         numeric(6, 3) not null default 0.700
    check (mileage_rate >= 0),

  -- When the auto-delete sweep last ran for this account. The app uses it
  -- to run the sweep at most once a day rather than on every page view.
  last_sweep_at        timestamptz,

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Expenses — what the work cost you
-- ---------------------------------------------------------------------
-- \`category\` is plain text with a check constraint rather than an enum:
-- an enum cannot have a value removed, and altering one inside a
-- re-runnable script is far more awkward than dropping and re-adding a
-- constraint.
create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,

  -- Both optional. An expense can belong to a job, to a customer, or to
  -- neither (a tool you bought for the truck). ON DELETE SET NULL, never
  -- CASCADE: deleting a job must not silently delete the receipt for the
  -- materials you bought for it — that is a tax record.
  job_id        uuid references public.jobs (id) on delete set null,
  customer_id   uuid references public.customers (id) on delete set null,

  expense_date  date not null default current_date,
  category      text not null default 'supplies',
  amount        numeric(12, 2) not null default 0 check (amount >= 0),
  vendor        text,
  notes         text,

  -- Bought on the customer's behalf and expected back from them.
  billable      boolean not null default false,
  reimbursed    boolean not null default false,

  -- Business-use share. Meals are 50% deductible; a phone might be 60%.
  deductible_pct numeric(5, 2) not null default 100
    check (deductible_pct >= 0 and deductible_pct <= 100),

  -- Set for category = 'mileage'. \`amount\` is still the dollar figure
  -- (miles x rate, worked out when the row is saved), so every total in
  -- the app can just sum \`amount\` without special-casing mileage.
  miles         numeric(8, 1) check (miles is null or miles >= 0),

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Dropped and re-added rather than guarded with "if not exists": adding a
-- category to src/lib/tax.ts has to be able to widen this on a re-run, and
-- a guard would silently leave the old, narrower list in place.
alter table public.expenses
  drop constraint if exists expenses_category_check;

alter table public.expenses
  add constraint expenses_category_check
  check (category in (
    -- On the job
    'materials', 'supplies', 'tools', 'equipment_rental',
    'disposal', 'subcontractor', 'safety', 'repairs',
    -- Vehicle
    'mileage', 'vehicle', 'travel', 'meals',
    -- Running the business
    'insurance', 'licenses', 'rent', 'utilities', 'phone',
    'software', 'office', 'advertising', 'professional',
    'training', 'bank_fees', 'other'
  ));

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, expense_date desc);

create index if not exists expenses_user_category_idx
  on public.expenses (user_id, category);

create index if not exists expenses_job_idx
  on public.expenses (job_id);

create index if not exists expenses_customer_idx
  on public.expenses (customer_id);

-- Money the customer still owes you for materials you fronted.
create index if not exists expenses_user_billable_idx
  on public.expenses (user_id, expense_date)
  where billable = true and reimbursed = false;

-- ---------------------------------------------------------------------
-- Media — job photos and receipt photos
-- ---------------------------------------------------------------------
-- One table rather than two: a photo is a photo, and the only difference
-- is what it hangs off. The check constraint makes sure it hangs off
-- exactly one thing, so a row can never be an orphan or ambiguous.
create table if not exists public.media (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  job_id        uuid references public.jobs (id) on delete cascade,
  expense_id    uuid references public.expenses (id) on delete cascade,

  -- Key inside the \`work-log-media\` storage bucket. Always begins with
  -- the owner's user id — the storage policies below rely on that.
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  caption       text,
  created_at    timestamptz not null default now(),

  constraint media_belongs_to_one
    check (num_nonnulls(job_id, expense_id) = 1)
);

create index if not exists media_job_idx
  on public.media (job_id, created_at);

create index if not exists media_expense_idx
  on public.media (expense_id, created_at);

create index if not exists media_user_idx
  on public.media (user_id);

-- ---------------------------------------------------------------------
-- Administrators — who is allowed to manage other accounts
-- ---------------------------------------------------------------------
-- Membership of this table is the whole of the permission. It is granted
-- exactly once, by provision-user.sql, to the account that file creates.
--
-- Note what is missing below: the table has row level security enabled and
-- a SELECT policy, and no INSERT, UPDATE or DELETE policy at all. A policy
-- that does not exist denies, so no signed-in user — administrator
-- included — can add a row here through the API. Being an administrator
-- therefore cannot be granted from inside the app, and an account created
-- by the admin console can never promote itself.
--
-- The SELECT policy is scoped to your own row, which is enough for the app
-- to ask "am I an administrator?" and not enough to enumerate who else is.
create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Keep paid_date honest: stamp it when a job is marked paid, clear it
-- when a job is flipped back to unpaid.
create or replace function public.sync_paid_date()
returns trigger
language plpgsql
as $$
begin
  if new.paid then
    if new.paid_date is null then
      new.paid_date := current_date;
    end if;
  else
    new.paid_date := null;
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_sync_paid_date on public.jobs;
create trigger jobs_sync_paid_date
  before insert or update on public.jobs
  for each row execute function public.sync_paid_date();

-- ---------------------------------------------------------------------
-- Auto-delete (the "Tidy up" sweep)
-- ---------------------------------------------------------------------
-- Turns a retention name into an interval. Kept as a function so the
-- sweep and the "what would be removed" preview can never disagree.
create or replace function public.retention_interval(period text)
returns interval
language sql
immutable
as $$
  select case period
    when 'week'  then interval '7 days'
    when 'month' then interval '1 month'
    when 'year'  then interval '1 year'
    else null
  end;
$$;

-- Which customers the sweep is allowed to archive.
--
-- Deliberately conservative. A customer is only ever eligible when ALL of
-- these hold:
--   * auto-delete is switched on for them (account default or override)
--   * they are not pinned
--   * they are not already in the Trash
--   * they owe you nothing — a single unpaid job makes them ineligible
--   * nothing has happened on their account inside the retention window
--
-- Note what this means in practice: it archives dead contacts and long
-- finished, fully paid customers. It will not touch anyone who owes you
-- money, no matter how old the debt.
create or replace function public.customers_due_for_archive(p_user_id uuid)
returns table (
  id             uuid,
  name           text,
  last_activity  timestamptz,
  job_count      bigint,
  outstanding    numeric
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with defaults as (
    select coalesce(
      (select customer_retention from public.user_settings where user_id = p_user_id),
      'never'
    ) as fallback
  ),
  rollup as (
    select
      c.id,
      c.name,
      coalesce(nullif(c.auto_delete, ''), d.fallback) as period,
      greatest(
        c.created_at,
        c.updated_at,
        coalesce(max(j.created_at), c.created_at),
        coalesce(max(j.job_date)::timestamptz, c.created_at)
      ) as last_activity,
      count(j.id) as job_count,
      coalesce(sum(j.amount) filter (where not j.paid), 0) as outstanding
    from public.customers c
    cross join defaults d
    left join public.jobs j on j.customer_id = c.id
    where c.user_id = p_user_id
      and c.deleted_at is null
      and not c.pinned
    group by c.id, c.name, c.auto_delete, c.created_at, c.updated_at, d.fallback
  )
  select r.id, r.name, r.last_activity, r.job_count, r.outstanding
  from rollup r
  where r.period is not null
    and r.period <> 'never'
    and r.outstanding = 0
    and r.last_activity < now() - public.retention_interval(r.period);
$$;

-- Archives everything the preview above lists, and returns how many.
--
-- SECURITY INVOKER: this runs as the signed-in user, so row-level
-- security still applies and the function can only ever touch that user's
-- own rows. It is called over RPC with the user's own session — the app
-- holds no service-role key and needs none.
create or replace function public.sweep_customers()
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  me      uuid := auth.uid();
  swept   integer := 0;
begin
  if me is null then
    return 0;
  end if;

  update public.customers c
     set deleted_at = now()
   where c.user_id = me
     and c.id in (select d.id from public.customers_due_for_archive(me) d);

  get diagnostics swept = row_count;

  insert into public.user_settings (user_id, last_sweep_at)
  values (me, now())
  on conflict (user_id) do update set last_sweep_at = now();

  return swept;
end;
$$;

-- ---------------------------------------------------------------------
-- Account administration
-- ---------------------------------------------------------------------
-- Creating and removing sign-in accounts normally means calling the GoTrue
-- Admin API, which needs the service-role key. That key bypasses row level
-- security completely, so putting it anywhere near this app would mean one
-- leaked value exposes every row in the database.
--
-- These functions do the same work in SQL instead. They are SECURITY
-- DEFINER, so they run with the privileges of the role that installed them
-- and can reach \`auth.users\` — but every one of them calls
-- require_app_admin() first, so the only thing that decides whether they do
-- anything is whether the *caller's own session* is an administrator. The
-- app keeps using the public anon key and nothing else.
--
-- They write \`auth.users\` and \`auth.identities\` exactly the way
-- provision-user.sql does, which is the same shape GoTrue itself creates
-- and has been verified against a real sign-in.

-- \`crypt()\` and \`gen_salt()\` live in \`extensions\` on Supabase and in
-- \`public\` on a plain Postgres, so both are on the path. A schema named
-- here that does not exist is ignored rather than being an error.

-- Answers "is the signed-in user an administrator?" — this is the one bit
-- of the table an ordinary account is allowed to learn, about itself.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

-- The gate every admin_* function opens with. Raises rather than returning
-- false, so a function that forgets to check the result still cannot do
-- work it should not.
create or replace function public.require_app_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You are not signed in.'
      using errcode = '42501';
  end if;

  if not exists (select 1 from public.app_admins where user_id = me) then
    raise exception 'Only an administrator can manage accounts.'
      using errcode = '42501';
  end if;

  return me;
end;
$$;

-- Usernames are mapped onto email addresses because Supabase Auth is
-- email-based. The domain is read back from an existing account rather
-- than written down again here: a new account has to land in the same
-- domain the app's username mapping uses, and copying the constant into a
-- third place is how those drift apart.
create or replace function public.admin_username_email(p_username text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_name   text := btrim(coalesce(p_username, ''));
  v_domain text;
begin
  if v_name = '' then
    raise exception 'Enter a username.' using errcode = '22023';
  end if;

  if position('@' in v_name) > 0 then
    raise exception 'Enter a username, not an email address.'
      using errcode = '22023';
  end if;

  if v_name !~ '^[A-Za-z0-9._-]{2,32}$' then
    raise exception 'A username must be 2 to 32 characters, using only letters, digits, dots, dashes and underscores.'
      using errcode = '22023';
  end if;

  select split_part(u.email, '@', 2)
    into v_domain
    from public.app_admins a
    join auth.users u on u.id = a.user_id
   order by a.created_at
   limit 1;

  return lower(v_name) || '@' || coalesce(nullif(v_domain, ''), 'worklogtracker.app');
end;
$$;

-- Every account, with enough context to make deleting one a decision
-- rather than a guess — hence the row counts.
create or replace function public.admin_list_users()
returns table (
  id              uuid,
  username        text,
  email           text,
  is_admin        boolean,
  created_at      timestamptz,
  last_sign_in_at timestamptz,
  job_count       bigint,
  customer_count  bigint,
  expense_count   bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.require_app_admin();

  return query
    select
      u.id,
      coalesce(
        nullif(btrim(u.raw_user_meta_data ->> 'username'), ''),
        split_part(u.email::text, '@', 1)
      )::text,
      u.email::text,
      (a.user_id is not null),
      u.created_at,
      u.last_sign_in_at,
      (select count(*) from public.jobs      j where j.user_id = u.id),
      (select count(*) from public.customers c where c.user_id = u.id),
      (select count(*) from public.expenses  e where e.user_id = u.id)
    from auth.users u
    left join public.app_admins a on a.user_id = u.id
    order by (a.user_id is not null) desc, lower(u.email::text);
end;
$$;

create or replace function public.admin_create_user(
  p_username text,
  p_password text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_name    text := btrim(coalesce(p_username, ''));
  v_email   text;
  v_user_id uuid := gen_random_uuid();
begin
  perform public.require_app_admin();
  v_email := public.admin_username_email(v_name);

  if length(coalesce(p_password, '')) < 8 then
    raise exception 'The password must be at least 8 characters.'
      using errcode = '22023';
  end if;

  if exists (select 1 from auth.users u where u.email = v_email) then
    raise exception 'The username "%" is already taken.', v_name
      using errcode = '23505';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token,
    email_change_token_new, email_change,
    email_change_token_current, reauthentication_token,
    phone_change, phone_change_token
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    -- Confirmed on creation: there is no inbox behind these addresses, so
    -- waiting for a confirmation link would mean waiting forever.
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', v_name, 'display_name', v_name),
    now(), now(),
    '', '', '', '', '', '', '', ''
  );

  -- GoTrue needs a matching identity row for password sign-in.
  insert into auth.identities (
    provider_id, user_id, identity_data, provider,
    last_sign_in_at, created_at, updated_at
  )
  values (
    v_user_id::text,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(), now(), now()
  );

  return v_user_id;
end;
$$;

-- Sets a password on any account, the administrator's own included.
create or replace function public.admin_set_password(
  p_user_id  uuid,
  p_password text
)
returns void
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform public.require_app_admin();

  if length(coalesce(p_password, '')) < 8 then
    raise exception 'The password must be at least 8 characters.'
      using errcode = '22023';
  end if;

  update auth.users
     set encrypted_password = crypt(p_password, gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at         = now()
   where id = p_user_id;

  if not found then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  -- Existing sessions keep working on a password change unless they are
  -- cleared, which is not what someone resetting a forgotten password
  -- expects. Signing the account out everywhere is the safer default.
  begin
    delete from auth.sessions where user_id = p_user_id;
  exception
    when undefined_table then null;
  end;
end;
$$;

-- Renaming an account moves its email, its metadata and its identity row
-- together. Miss the identity row and sign-in starts failing for reasons
-- that are very hard to see.
create or replace function public.admin_set_username(
  p_user_id  uuid,
  p_username text
)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_name  text := btrim(coalesce(p_username, ''));
  v_email text;
begin
  perform public.require_app_admin();
  v_email := public.admin_username_email(v_name);

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from auth.users u
     where u.email = v_email and u.id <> p_user_id
  ) then
    raise exception 'The username "%" is already taken.', v_name
      using errcode = '23505';
  end if;

  update auth.users
     set email              = v_email,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
                                || jsonb_build_object(
                                     'username', v_name,
                                     'display_name', v_name
                                   ),
         updated_at         = now()
   where id = p_user_id;

  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb)
                           || jsonb_build_object('email', v_email),
         updated_at    = now()
   where user_id = p_user_id
     and provider = 'email';
end;
$$;

-- Deleting an account deletes everything it ever recorded: jobs,
-- customers, expenses and photos all hang off auth.users with ON DELETE
-- CASCADE. There is no undo, which is why the console shows the row counts
-- and asks the caller to type the username back.
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid;
begin
  me := public.require_app_admin();

  if p_user_id = me then
    raise exception 'You cannot delete the account you are signed in with.'
      using errcode = '42501';
  end if;

  -- Belt and braces: the check above already stops the usual case, but an
  -- administrator must not be removable by another administrator either,
  -- or the app can be left with nobody who can manage it.
  if exists (select 1 from public.app_admins a where a.user_id = p_user_id) then
    raise exception 'Administrator accounts cannot be deleted.'
      using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  -- Stored files are not rows and do not cascade. Their keys begin with
  -- the owner's user id, which is what makes them findable here.
  if to_regclass('storage.objects') is not null then
    begin
      delete from storage.objects
       where bucket_id = 'work-log-media'
         and split_part(name, '/', 1) = p_user_id::text;
    exception
      when others then
        raise warning 'Could not remove stored files for %; delete them from the Storage dashboard.', p_user_id;
    end;
  end if;

  delete from auth.users where id = p_user_id;
end;
$$;

-- Bootstrap for a database that existed before administrators did.
--
-- provision-user.sql is what grants the right, but a deployment set up by
-- an earlier version of this app has already got its account and will not
-- be running that file again — re-running it would reset the password. So
-- when this schema is applied to a database that has exactly one account
-- and no administrator, that account becomes the administrator. There is
-- only one candidate, and it is the person already using the app.
--
-- Anything else is left alone and said out loud: with no accounts,
-- provision-user.sql is about to create the administrator anyway, and with
-- several, picking one would be a guess.
do $$
declare
  v_count integer;
  v_id    uuid;
begin
  if exists (select 1 from public.app_admins) then
    return;
  end if;

  -- Counted and fetched separately: there is no min() for uuid before
  -- PostgreSQL 18, and Supabase is on 17.
  select count(*) into v_count from auth.users;

  if v_count = 1 then
    select id into v_id from auth.users limit 1;
    insert into public.app_admins (user_id) values (v_id)
    on conflict (user_id) do nothing;
    raise notice 'The only existing account is now the administrator.';
  elsif v_count = 0 then
    raise notice 'No accounts yet — provision-user.sql creates the administrator.';
  else
    raise warning 'There are % accounts and no administrator, so none was '
      'chosen. Set v_username in provision-user.sql to the one you want and '
      'run that file.', v_count;
  end if;
end $$;

-- The functions are self-guarding, but there is no reason for a signed-out
-- visitor to be able to call them at all.
revoke all on function public.is_app_admin()                       from public;
revoke all on function public.require_app_admin()                  from public;
revoke all on function public.admin_username_email(text)           from public;
revoke all on function public.admin_list_users()                   from public;
revoke all on function public.admin_create_user(text, text)        from public;
revoke all on function public.admin_set_password(uuid, text)       from public;
revoke all on function public.admin_set_username(uuid, text)       from public;
revoke all on function public.admin_delete_user(uuid)              from public;

grant execute on function public.is_app_admin()                    to authenticated;
grant execute on function public.admin_list_users()                to authenticated;
grant execute on function public.admin_create_user(text, text)     to authenticated;
grant execute on function public.admin_set_password(uuid, text)    to authenticated;
grant execute on function public.admin_set_username(uuid, text)    to authenticated;
grant execute on function public.admin_delete_user(uuid)           to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security — every row is private to the user who created it
-- ---------------------------------------------------------------------
alter table public.customers     enable row level security;
alter table public.jobs          enable row level security;
alter table public.expenses      enable row level security;
alter table public.media         enable row level security;
alter table public.user_settings enable row level security;
alter table public.app_admins    enable row level security;

drop policy if exists "customers are private" on public.customers;
create policy "customers are private"
  on public.customers
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "jobs are private" on public.jobs;
create policy "jobs are private"
  on public.jobs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "expenses are private" on public.expenses;
create policy "expenses are private"
  on public.expenses
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "media is private" on public.media;
create policy "media is private"
  on public.media
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "settings are private" on public.user_settings;
create policy "settings are private"
  on public.user_settings
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- SELECT only, and only your own row. There is deliberately no INSERT,
-- UPDATE or DELETE policy: with row level security on, an operation with
-- no policy is denied, so administrator rights cannot be granted or
-- revoked through the API by anyone at all. The only way in is
-- provision-user.sql, run against the database directly.
drop policy if exists "see whether you are an admin" on public.app_admins;
create policy "see whether you are an admin"
  on public.app_admins
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Storage — the photo bucket
-- ---------------------------------------------------------------------
-- Wrapped in a guard because CI applies this file to a plain Postgres
-- container, which has no \`storage\` schema. On Supabase it runs; in CI it
-- is skipped and the rest of the file still applies cleanly.
do $$
begin
  if to_regnamespace('storage') is null then
    raise notice 'storage schema not present — skipping bucket setup (expected in CI)';
    return;
  end if;

  -- Private bucket. Photos are reached through short-lived signed URLs,
  -- never a public link.
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'work-log-media',
    'work-log-media',
    false,
    10485760, -- 10 MB; the uploader downscales before it ever gets here
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
  )
  on conflict (id) do update
    set public             = excluded.public,
        file_size_limit    = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  -- Every object key starts with the owner's user id, so the first path
  -- segment is the authorisation check.
  --
  -- One EXECUTE per statement: PL/pgSQL's EXECUTE takes a single command,
  -- and storage.objects is owned by supabase_storage_admin, so policy
  -- changes can be refused depending on how the project was created. That
  -- is caught below and reported rather than aborting the whole script —
  -- the four policies can then be added from the dashboard.
  begin
    execute 'drop policy if exists "own media read" on storage.objects';
    execute $pol$
      create policy "own media read"
        on storage.objects for select to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media insert" on storage.objects';
    execute $pol$
      create policy "own media insert"
        on storage.objects for insert to authenticated
        with check (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media update" on storage.objects';
    execute $pol$
      create policy "own media update"
        on storage.objects for update to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media delete" on storage.objects';
    execute $pol$
      create policy "own media delete"
        on storage.objects for delete to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    raise notice 'storage policies installed';
  exception
    when insufficient_privilege then
      raise warning 'Could not set storage policies (owned by another role). '
        'Add them from Storage -> Policies on the work-log-media bucket.';
  end;
end $$;


-- ####################################################################
-- # 2 of 2 — provision-user.sql
-- ####################################################################

-- =====================================================================
-- Work Log Tracker — create the sign-in account
-- ---------------------------------------------------------------------
-- Run this in the Supabase SQL Editor AFTER schema.sql.
--
-- It creates the login account directly, so there is no confirmation
-- email to click and no signup form to fill in. Re-running it resets the
-- password to whatever is set below rather than erroring.
--
-- The app signs in with a USERNAME. Internally that username is mapped to
-- an email address (\`<username>@worklogtracker.app\`) because Supabase Auth
-- is email-based. Change USERNAME/PASSWORD below to whatever you want —
-- just keep the domain matching NEXT_PUBLIC_USERNAME_DOMAIN in the app.
--
-- !! CHANGE THE PASSWORD BELOW !!
-- The value committed here is a starter credential so the app works the
-- moment you deploy it. It is in version control, which means it is not a
-- secret: anyone who can read this repository can read it. Set your own
-- before the log holds anything you care about, and run this file again —
-- re-running resets the password rather than failing.
-- =====================================================================

do $$
declare
  v_username text := 'Jake';
  v_password text := 'nrUXs4gdBG3p=D+Y4J';
  v_domain   text := 'worklogtracker.app';
  v_email    text;
  v_user_id  uuid;
begin
  v_email := lower(v_username) || '@' || v_domain;

  select id into v_user_id from auth.users where email = v_email;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token,
      email_change_token_new, email_change,
      email_change_token_current, reauthentication_token,
      phone_change, phone_change_token
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('username', v_username, 'display_name', v_username),
      now(), now(),
      '', '', '', '', '', '', '', ''
    );

    -- GoTrue needs a matching identity row for password sign-in.
    insert into auth.identities (
      provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    )
    values (
      v_user_id::text,
      v_user_id,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(), now(), now()
    );

    raise notice 'Created login "%" (%). Password is set.', v_username, v_email;
  else
    update auth.users
       set encrypted_password = crypt(v_password, gen_salt('bf')),
           email_confirmed_at = coalesce(email_confirmed_at, now()),
           raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
             || jsonb_build_object('username', v_username, 'display_name', v_username),
           updated_at = now()
     where id = v_user_id;

    raise notice 'Login "%" already existed (%) — password reset.', v_username, v_email;
  end if;

  -- This account is the administrator: the one that can create, rename,
  -- re-password and delete the others from inside the app.
  --
  -- The grant happens here, against the database directly, and nowhere
  -- else. public.app_admins has row level security on and no INSERT policy
  -- at all, so nothing reached through the API — not even this account —
  -- can add a second administrator or promote an account it creates.
  -- Making someone else an administrator means editing and running this
  -- file, which is the intended amount of friction.
  insert into public.app_admins (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  raise notice 'Login "%" is the administrator.', v_username;
end $$;
`;

/** The schema alone. No password in it, so it is safe to show at any time. */
export const SCHEMA_SQL = `-- =====================================================================
-- Work Log Tracker — Supabase schema
-- ---------------------------------------------------------------------
-- Run this once in the Supabase SQL Editor (Dashboard -> SQL Editor ->
-- New query -> paste -> Run). It is safe to re-run: every statement is
-- written to be idempotent.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) > 0),
  phone       text,
  email       text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Columns added after the first release. Written as separate statements
-- so an existing database picks them up on a re-run.
alter table public.customers
  add column if not exists pinned boolean not null default false;

-- Soft delete. A row with deleted_at set is in the Trash: hidden from
-- every screen, still on disk, restorable.
alter table public.customers
  add column if not exists deleted_at timestamptz;

-- Per-customer override of the account-wide auto-delete setting.
-- NULL means "follow the account default".
alter table public.customers
  add column if not exists auto_delete text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'customers_auto_delete_check'
  ) then
    alter table public.customers
      add constraint customers_auto_delete_check
      check (auto_delete is null or auto_delete in ('never', 'week', 'month', 'year'));
  end if;
end $$;

-- One customer name per user (case-insensitive), so "Bob Smith" and
-- "bob smith" cannot drift into two separate ledgers.
--
-- Scoped to live rows only: a name sitting in the Trash must not block
-- you from using that name again. The pre-soft-delete index is dropped
-- first so an existing database is migrated rather than left with both.
drop index if exists public.customers_user_name_key;

create unique index if not exists customers_user_name_live_key
  on public.customers (user_id, lower(btrim(name)))
  where deleted_at is null;

create index if not exists customers_user_id_idx
  on public.customers (user_id);

-- The Trash screen and the auto-delete sweep both filter on this.
create index if not exists customers_user_deleted_idx
  on public.customers (user_id, deleted_at);

-- ---------------------------------------------------------------------
-- Jobs (the work log itself)
-- ---------------------------------------------------------------------
create table if not exists public.jobs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  customer_id  uuid not null references public.customers (id) on delete cascade,
  job_date     date not null default current_date,
  hours        numeric(8, 2) not null default 0 check (hours >= 0),
  amount       numeric(12, 2) not null default 0 check (amount >= 0),
  paid         boolean not null default false,
  paid_date    date,
  address      text,
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists jobs_user_date_idx
  on public.jobs (user_id, job_date desc);

create index if not exists jobs_user_paid_idx
  on public.jobs (user_id, paid);

create index if not exists jobs_customer_idx
  on public.jobs (customer_id);

-- Unpaid jobs are the hot path ("who owes me money"), so give them a
-- dedicated partial index.
create index if not exists jobs_user_unpaid_idx
  on public.jobs (user_id, job_date)
  where paid = false;

-- ---------------------------------------------------------------------
-- Account settings — one row per user
-- ---------------------------------------------------------------------
-- The app never depends on this row existing: getSettings() falls back to
-- the same defaults declared here, so an account that has never opened the
-- Settings screen behaves exactly like one that saved the defaults.
create table if not exists public.user_settings (
  user_id              uuid primary key references auth.users (id) on delete cascade,

  -- Which fields the job form insists on. All off by default, so turning
  -- none of them on leaves the app behaving exactly as it did before.
  require_address      boolean not null default false,
  require_description  boolean not null default false,
  require_hours        boolean not null default false,
  require_amount       boolean not null default false,

  -- Auto-delete. 'never' is the default: nothing is ever removed unless
  -- you deliberately turn this on.
  customer_retention   text not null default 'never'
    check (customer_retention in ('never', 'week', 'month', 'year')),

  -- How long an archived customer waits in the Trash before it can be
  -- purged for good.
  trash_grace_days     integer not null default 30
    check (trash_grace_days between 1 and 365),

  -- Optional convenience: fills in the amount from the hours you type.
  default_hourly_rate  numeric(10, 2)
    check (default_hourly_rate is null or default_hourly_rate >= 0),

  -- Cents per mile for the standard-mileage deduction. 2025 IRS rate.
  mileage_rate         numeric(6, 3) not null default 0.700
    check (mileage_rate >= 0),

  -- When the auto-delete sweep last ran for this account. The app uses it
  -- to run the sweep at most once a day rather than on every page view.
  last_sweep_at        timestamptz,

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Expenses — what the work cost you
-- ---------------------------------------------------------------------
-- \`category\` is plain text with a check constraint rather than an enum:
-- an enum cannot have a value removed, and altering one inside a
-- re-runnable script is far more awkward than dropping and re-adding a
-- constraint.
create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,

  -- Both optional. An expense can belong to a job, to a customer, or to
  -- neither (a tool you bought for the truck). ON DELETE SET NULL, never
  -- CASCADE: deleting a job must not silently delete the receipt for the
  -- materials you bought for it — that is a tax record.
  job_id        uuid references public.jobs (id) on delete set null,
  customer_id   uuid references public.customers (id) on delete set null,

  expense_date  date not null default current_date,
  category      text not null default 'supplies',
  amount        numeric(12, 2) not null default 0 check (amount >= 0),
  vendor        text,
  notes         text,

  -- Bought on the customer's behalf and expected back from them.
  billable      boolean not null default false,
  reimbursed    boolean not null default false,

  -- Business-use share. Meals are 50% deductible; a phone might be 60%.
  deductible_pct numeric(5, 2) not null default 100
    check (deductible_pct >= 0 and deductible_pct <= 100),

  -- Set for category = 'mileage'. \`amount\` is still the dollar figure
  -- (miles x rate, worked out when the row is saved), so every total in
  -- the app can just sum \`amount\` without special-casing mileage.
  miles         numeric(8, 1) check (miles is null or miles >= 0),

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Dropped and re-added rather than guarded with "if not exists": adding a
-- category to src/lib/tax.ts has to be able to widen this on a re-run, and
-- a guard would silently leave the old, narrower list in place.
alter table public.expenses
  drop constraint if exists expenses_category_check;

alter table public.expenses
  add constraint expenses_category_check
  check (category in (
    -- On the job
    'materials', 'supplies', 'tools', 'equipment_rental',
    'disposal', 'subcontractor', 'safety', 'repairs',
    -- Vehicle
    'mileage', 'vehicle', 'travel', 'meals',
    -- Running the business
    'insurance', 'licenses', 'rent', 'utilities', 'phone',
    'software', 'office', 'advertising', 'professional',
    'training', 'bank_fees', 'other'
  ));

create index if not exists expenses_user_date_idx
  on public.expenses (user_id, expense_date desc);

create index if not exists expenses_user_category_idx
  on public.expenses (user_id, category);

create index if not exists expenses_job_idx
  on public.expenses (job_id);

create index if not exists expenses_customer_idx
  on public.expenses (customer_id);

-- Money the customer still owes you for materials you fronted.
create index if not exists expenses_user_billable_idx
  on public.expenses (user_id, expense_date)
  where billable = true and reimbursed = false;

-- ---------------------------------------------------------------------
-- Media — job photos and receipt photos
-- ---------------------------------------------------------------------
-- One table rather than two: a photo is a photo, and the only difference
-- is what it hangs off. The check constraint makes sure it hangs off
-- exactly one thing, so a row can never be an orphan or ambiguous.
create table if not exists public.media (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  job_id        uuid references public.jobs (id) on delete cascade,
  expense_id    uuid references public.expenses (id) on delete cascade,

  -- Key inside the \`work-log-media\` storage bucket. Always begins with
  -- the owner's user id — the storage policies below rely on that.
  storage_path  text not null unique,
  mime_type     text,
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  caption       text,
  created_at    timestamptz not null default now(),

  constraint media_belongs_to_one
    check (num_nonnulls(job_id, expense_id) = 1)
);

create index if not exists media_job_idx
  on public.media (job_id, created_at);

create index if not exists media_expense_idx
  on public.media (expense_id, created_at);

create index if not exists media_user_idx
  on public.media (user_id);

-- ---------------------------------------------------------------------
-- Administrators — who is allowed to manage other accounts
-- ---------------------------------------------------------------------
-- Membership of this table is the whole of the permission. It is granted
-- exactly once, by provision-user.sql, to the account that file creates.
--
-- Note what is missing below: the table has row level security enabled and
-- a SELECT policy, and no INSERT, UPDATE or DELETE policy at all. A policy
-- that does not exist denies, so no signed-in user — administrator
-- included — can add a row here through the API. Being an administrator
-- therefore cannot be granted from inside the app, and an account created
-- by the admin console can never promote itself.
--
-- The SELECT policy is scoped to your own row, which is enough for the app
-- to ask "am I an administrator?" and not enough to enumerate who else is.
create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

drop trigger if exists expenses_set_updated_at on public.expenses;
create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Keep paid_date honest: stamp it when a job is marked paid, clear it
-- when a job is flipped back to unpaid.
create or replace function public.sync_paid_date()
returns trigger
language plpgsql
as $$
begin
  if new.paid then
    if new.paid_date is null then
      new.paid_date := current_date;
    end if;
  else
    new.paid_date := null;
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_sync_paid_date on public.jobs;
create trigger jobs_sync_paid_date
  before insert or update on public.jobs
  for each row execute function public.sync_paid_date();

-- ---------------------------------------------------------------------
-- Auto-delete (the "Tidy up" sweep)
-- ---------------------------------------------------------------------
-- Turns a retention name into an interval. Kept as a function so the
-- sweep and the "what would be removed" preview can never disagree.
create or replace function public.retention_interval(period text)
returns interval
language sql
immutable
as $$
  select case period
    when 'week'  then interval '7 days'
    when 'month' then interval '1 month'
    when 'year'  then interval '1 year'
    else null
  end;
$$;

-- Which customers the sweep is allowed to archive.
--
-- Deliberately conservative. A customer is only ever eligible when ALL of
-- these hold:
--   * auto-delete is switched on for them (account default or override)
--   * they are not pinned
--   * they are not already in the Trash
--   * they owe you nothing — a single unpaid job makes them ineligible
--   * nothing has happened on their account inside the retention window
--
-- Note what this means in practice: it archives dead contacts and long
-- finished, fully paid customers. It will not touch anyone who owes you
-- money, no matter how old the debt.
create or replace function public.customers_due_for_archive(p_user_id uuid)
returns table (
  id             uuid,
  name           text,
  last_activity  timestamptz,
  job_count      bigint,
  outstanding    numeric
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with defaults as (
    select coalesce(
      (select customer_retention from public.user_settings where user_id = p_user_id),
      'never'
    ) as fallback
  ),
  rollup as (
    select
      c.id,
      c.name,
      coalesce(nullif(c.auto_delete, ''), d.fallback) as period,
      greatest(
        c.created_at,
        c.updated_at,
        coalesce(max(j.created_at), c.created_at),
        coalesce(max(j.job_date)::timestamptz, c.created_at)
      ) as last_activity,
      count(j.id) as job_count,
      coalesce(sum(j.amount) filter (where not j.paid), 0) as outstanding
    from public.customers c
    cross join defaults d
    left join public.jobs j on j.customer_id = c.id
    where c.user_id = p_user_id
      and c.deleted_at is null
      and not c.pinned
    group by c.id, c.name, c.auto_delete, c.created_at, c.updated_at, d.fallback
  )
  select r.id, r.name, r.last_activity, r.job_count, r.outstanding
  from rollup r
  where r.period is not null
    and r.period <> 'never'
    and r.outstanding = 0
    and r.last_activity < now() - public.retention_interval(r.period);
$$;

-- Archives everything the preview above lists, and returns how many.
--
-- SECURITY INVOKER: this runs as the signed-in user, so row-level
-- security still applies and the function can only ever touch that user's
-- own rows. It is called over RPC with the user's own session — the app
-- holds no service-role key and needs none.
create or replace function public.sweep_customers()
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  me      uuid := auth.uid();
  swept   integer := 0;
begin
  if me is null then
    return 0;
  end if;

  update public.customers c
     set deleted_at = now()
   where c.user_id = me
     and c.id in (select d.id from public.customers_due_for_archive(me) d);

  get diagnostics swept = row_count;

  insert into public.user_settings (user_id, last_sweep_at)
  values (me, now())
  on conflict (user_id) do update set last_sweep_at = now();

  return swept;
end;
$$;

-- ---------------------------------------------------------------------
-- Account administration
-- ---------------------------------------------------------------------
-- Creating and removing sign-in accounts normally means calling the GoTrue
-- Admin API, which needs the service-role key. That key bypasses row level
-- security completely, so putting it anywhere near this app would mean one
-- leaked value exposes every row in the database.
--
-- These functions do the same work in SQL instead. They are SECURITY
-- DEFINER, so they run with the privileges of the role that installed them
-- and can reach \`auth.users\` — but every one of them calls
-- require_app_admin() first, so the only thing that decides whether they do
-- anything is whether the *caller's own session* is an administrator. The
-- app keeps using the public anon key and nothing else.
--
-- They write \`auth.users\` and \`auth.identities\` exactly the way
-- provision-user.sql does, which is the same shape GoTrue itself creates
-- and has been verified against a real sign-in.

-- \`crypt()\` and \`gen_salt()\` live in \`extensions\` on Supabase and in
-- \`public\` on a plain Postgres, so both are on the path. A schema named
-- here that does not exist is ignored rather than being an error.

-- Answers "is the signed-in user an administrator?" — this is the one bit
-- of the table an ordinary account is allowed to learn, about itself.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

-- The gate every admin_* function opens with. Raises rather than returning
-- false, so a function that forgets to check the result still cannot do
-- work it should not.
create or replace function public.require_app_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You are not signed in.'
      using errcode = '42501';
  end if;

  if not exists (select 1 from public.app_admins where user_id = me) then
    raise exception 'Only an administrator can manage accounts.'
      using errcode = '42501';
  end if;

  return me;
end;
$$;

-- Usernames are mapped onto email addresses because Supabase Auth is
-- email-based. The domain is read back from an existing account rather
-- than written down again here: a new account has to land in the same
-- domain the app's username mapping uses, and copying the constant into a
-- third place is how those drift apart.
create or replace function public.admin_username_email(p_username text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_name   text := btrim(coalesce(p_username, ''));
  v_domain text;
begin
  if v_name = '' then
    raise exception 'Enter a username.' using errcode = '22023';
  end if;

  if position('@' in v_name) > 0 then
    raise exception 'Enter a username, not an email address.'
      using errcode = '22023';
  end if;

  if v_name !~ '^[A-Za-z0-9._-]{2,32}$' then
    raise exception 'A username must be 2 to 32 characters, using only letters, digits, dots, dashes and underscores.'
      using errcode = '22023';
  end if;

  select split_part(u.email, '@', 2)
    into v_domain
    from public.app_admins a
    join auth.users u on u.id = a.user_id
   order by a.created_at
   limit 1;

  return lower(v_name) || '@' || coalesce(nullif(v_domain, ''), 'worklogtracker.app');
end;
$$;

-- Every account, with enough context to make deleting one a decision
-- rather than a guess — hence the row counts.
create or replace function public.admin_list_users()
returns table (
  id              uuid,
  username        text,
  email           text,
  is_admin        boolean,
  created_at      timestamptz,
  last_sign_in_at timestamptz,
  job_count       bigint,
  customer_count  bigint,
  expense_count   bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.require_app_admin();

  return query
    select
      u.id,
      coalesce(
        nullif(btrim(u.raw_user_meta_data ->> 'username'), ''),
        split_part(u.email::text, '@', 1)
      )::text,
      u.email::text,
      (a.user_id is not null),
      u.created_at,
      u.last_sign_in_at,
      (select count(*) from public.jobs      j where j.user_id = u.id),
      (select count(*) from public.customers c where c.user_id = u.id),
      (select count(*) from public.expenses  e where e.user_id = u.id)
    from auth.users u
    left join public.app_admins a on a.user_id = u.id
    order by (a.user_id is not null) desc, lower(u.email::text);
end;
$$;

create or replace function public.admin_create_user(
  p_username text,
  p_password text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_name    text := btrim(coalesce(p_username, ''));
  v_email   text;
  v_user_id uuid := gen_random_uuid();
begin
  perform public.require_app_admin();
  v_email := public.admin_username_email(v_name);

  if length(coalesce(p_password, '')) < 8 then
    raise exception 'The password must be at least 8 characters.'
      using errcode = '22023';
  end if;

  if exists (select 1 from auth.users u where u.email = v_email) then
    raise exception 'The username "%" is already taken.', v_name
      using errcode = '23505';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, recovery_token,
    email_change_token_new, email_change,
    email_change_token_current, reauthentication_token,
    phone_change, phone_change_token
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    crypt(p_password, gen_salt('bf')),
    -- Confirmed on creation: there is no inbox behind these addresses, so
    -- waiting for a confirmation link would mean waiting forever.
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', v_name, 'display_name', v_name),
    now(), now(),
    '', '', '', '', '', '', '', ''
  );

  -- GoTrue needs a matching identity row for password sign-in.
  insert into auth.identities (
    provider_id, user_id, identity_data, provider,
    last_sign_in_at, created_at, updated_at
  )
  values (
    v_user_id::text,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(), now(), now()
  );

  return v_user_id;
end;
$$;

-- Sets a password on any account, the administrator's own included.
create or replace function public.admin_set_password(
  p_user_id  uuid,
  p_password text
)
returns void
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  perform public.require_app_admin();

  if length(coalesce(p_password, '')) < 8 then
    raise exception 'The password must be at least 8 characters.'
      using errcode = '22023';
  end if;

  update auth.users
     set encrypted_password = crypt(p_password, gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at         = now()
   where id = p_user_id;

  if not found then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  -- Existing sessions keep working on a password change unless they are
  -- cleared, which is not what someone resetting a forgotten password
  -- expects. Signing the account out everywhere is the safer default.
  begin
    delete from auth.sessions where user_id = p_user_id;
  exception
    when undefined_table then null;
  end;
end;
$$;

-- Renaming an account moves its email, its metadata and its identity row
-- together. Miss the identity row and sign-in starts failing for reasons
-- that are very hard to see.
create or replace function public.admin_set_username(
  p_user_id  uuid,
  p_username text
)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_name  text := btrim(coalesce(p_username, ''));
  v_email text;
begin
  perform public.require_app_admin();
  v_email := public.admin_username_email(v_name);

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from auth.users u
     where u.email = v_email and u.id <> p_user_id
  ) then
    raise exception 'The username "%" is already taken.', v_name
      using errcode = '23505';
  end if;

  update auth.users
     set email              = v_email,
         raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
                                || jsonb_build_object(
                                     'username', v_name,
                                     'display_name', v_name
                                   ),
         updated_at         = now()
   where id = p_user_id;

  update auth.identities
     set identity_data = coalesce(identity_data, '{}'::jsonb)
                           || jsonb_build_object('email', v_email),
         updated_at    = now()
   where user_id = p_user_id
     and provider = 'email';
end;
$$;

-- Deleting an account deletes everything it ever recorded: jobs,
-- customers, expenses and photos all hang off auth.users with ON DELETE
-- CASCADE. There is no undo, which is why the console shows the row counts
-- and asks the caller to type the username back.
create or replace function public.admin_delete_user(p_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  me uuid;
begin
  me := public.require_app_admin();

  if p_user_id = me then
    raise exception 'You cannot delete the account you are signed in with.'
      using errcode = '42501';
  end if;

  -- Belt and braces: the check above already stops the usual case, but an
  -- administrator must not be removable by another administrator either,
  -- or the app can be left with nobody who can manage it.
  if exists (select 1 from public.app_admins a where a.user_id = p_user_id) then
    raise exception 'Administrator accounts cannot be deleted.'
      using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;

  -- Stored files are not rows and do not cascade. Their keys begin with
  -- the owner's user id, which is what makes them findable here.
  if to_regclass('storage.objects') is not null then
    begin
      delete from storage.objects
       where bucket_id = 'work-log-media'
         and split_part(name, '/', 1) = p_user_id::text;
    exception
      when others then
        raise warning 'Could not remove stored files for %; delete them from the Storage dashboard.', p_user_id;
    end;
  end if;

  delete from auth.users where id = p_user_id;
end;
$$;

-- Bootstrap for a database that existed before administrators did.
--
-- provision-user.sql is what grants the right, but a deployment set up by
-- an earlier version of this app has already got its account and will not
-- be running that file again — re-running it would reset the password. So
-- when this schema is applied to a database that has exactly one account
-- and no administrator, that account becomes the administrator. There is
-- only one candidate, and it is the person already using the app.
--
-- Anything else is left alone and said out loud: with no accounts,
-- provision-user.sql is about to create the administrator anyway, and with
-- several, picking one would be a guess.
do $$
declare
  v_count integer;
  v_id    uuid;
begin
  if exists (select 1 from public.app_admins) then
    return;
  end if;

  -- Counted and fetched separately: there is no min() for uuid before
  -- PostgreSQL 18, and Supabase is on 17.
  select count(*) into v_count from auth.users;

  if v_count = 1 then
    select id into v_id from auth.users limit 1;
    insert into public.app_admins (user_id) values (v_id)
    on conflict (user_id) do nothing;
    raise notice 'The only existing account is now the administrator.';
  elsif v_count = 0 then
    raise notice 'No accounts yet — provision-user.sql creates the administrator.';
  else
    raise warning 'There are % accounts and no administrator, so none was '
      'chosen. Set v_username in provision-user.sql to the one you want and '
      'run that file.', v_count;
  end if;
end $$;

-- The functions are self-guarding, but there is no reason for a signed-out
-- visitor to be able to call them at all.
revoke all on function public.is_app_admin()                       from public;
revoke all on function public.require_app_admin()                  from public;
revoke all on function public.admin_username_email(text)           from public;
revoke all on function public.admin_list_users()                   from public;
revoke all on function public.admin_create_user(text, text)        from public;
revoke all on function public.admin_set_password(uuid, text)       from public;
revoke all on function public.admin_set_username(uuid, text)       from public;
revoke all on function public.admin_delete_user(uuid)              from public;

grant execute on function public.is_app_admin()                    to authenticated;
grant execute on function public.admin_list_users()                to authenticated;
grant execute on function public.admin_create_user(text, text)     to authenticated;
grant execute on function public.admin_set_password(uuid, text)    to authenticated;
grant execute on function public.admin_set_username(uuid, text)    to authenticated;
grant execute on function public.admin_delete_user(uuid)           to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security — every row is private to the user who created it
-- ---------------------------------------------------------------------
alter table public.customers     enable row level security;
alter table public.jobs          enable row level security;
alter table public.expenses      enable row level security;
alter table public.media         enable row level security;
alter table public.user_settings enable row level security;
alter table public.app_admins    enable row level security;

drop policy if exists "customers are private" on public.customers;
create policy "customers are private"
  on public.customers
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "jobs are private" on public.jobs;
create policy "jobs are private"
  on public.jobs
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "expenses are private" on public.expenses;
create policy "expenses are private"
  on public.expenses
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "media is private" on public.media;
create policy "media is private"
  on public.media
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "settings are private" on public.user_settings;
create policy "settings are private"
  on public.user_settings
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- SELECT only, and only your own row. There is deliberately no INSERT,
-- UPDATE or DELETE policy: with row level security on, an operation with
-- no policy is denied, so administrator rights cannot be granted or
-- revoked through the API by anyone at all. The only way in is
-- provision-user.sql, run against the database directly.
drop policy if exists "see whether you are an admin" on public.app_admins;
create policy "see whether you are an admin"
  on public.app_admins
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Storage — the photo bucket
-- ---------------------------------------------------------------------
-- Wrapped in a guard because CI applies this file to a plain Postgres
-- container, which has no \`storage\` schema. On Supabase it runs; in CI it
-- is skipped and the rest of the file still applies cleanly.
do $$
begin
  if to_regnamespace('storage') is null then
    raise notice 'storage schema not present — skipping bucket setup (expected in CI)';
    return;
  end if;

  -- Private bucket. Photos are reached through short-lived signed URLs,
  -- never a public link.
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'work-log-media',
    'work-log-media',
    false,
    10485760, -- 10 MB; the uploader downscales before it ever gets here
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
  )
  on conflict (id) do update
    set public             = excluded.public,
        file_size_limit    = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  -- Every object key starts with the owner's user id, so the first path
  -- segment is the authorisation check.
  --
  -- One EXECUTE per statement: PL/pgSQL's EXECUTE takes a single command,
  -- and storage.objects is owned by supabase_storage_admin, so policy
  -- changes can be refused depending on how the project was created. That
  -- is caught below and reported rather than aborting the whole script —
  -- the four policies can then be added from the dashboard.
  begin
    execute 'drop policy if exists "own media read" on storage.objects';
    execute $pol$
      create policy "own media read"
        on storage.objects for select to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media insert" on storage.objects';
    execute $pol$
      create policy "own media insert"
        on storage.objects for insert to authenticated
        with check (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media update" on storage.objects';
    execute $pol$
      create policy "own media update"
        on storage.objects for update to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    execute 'drop policy if exists "own media delete" on storage.objects';
    execute $pol$
      create policy "own media delete"
        on storage.objects for delete to authenticated
        using (
          bucket_id = 'work-log-media'
          and (storage.foldername(name))[1] = auth.uid()::text
        )
    $pol$;

    raise notice 'storage policies installed';
  exception
    when insufficient_privilege then
      raise warning 'Could not set storage policies (owned by another role). '
        'Add them from Storage -> Policies on the work-log-media bucket.';
  end;
end $$;
`;
