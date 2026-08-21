// GENERATED FILE. Do not edit.
// Produced by supabase/build-setup-all.sh from setup-all.sql.
// Run that script and commit the result after changing any SQL.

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

-- One customer name per user (case-insensitive), so "Bob Smith" and
-- "bob smith" cannot drift into two separate ledgers.
create unique index if not exists customers_user_name_key
  on public.customers (user_id, lower(btrim(name)));

create index if not exists customers_user_id_idx
  on public.customers (user_id);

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
-- Row Level Security — every row is private to the user who created it
-- ---------------------------------------------------------------------
alter table public.customers enable row level security;
alter table public.jobs      enable row level security;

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
end $$;
`;
