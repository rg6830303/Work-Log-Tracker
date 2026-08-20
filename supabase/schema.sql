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
