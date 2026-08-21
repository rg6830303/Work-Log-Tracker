-- =====================================================================
-- CI only. Proves the row-level security policies actually isolate one
-- account from another, rather than merely existing.
--
-- Everything runs as the `authenticated` role with a JWT subject claim
-- set, which is exactly how PostgREST executes a request on Supabase. Any
-- assertion that fails raises, so the job goes red.
--
-- Assumes supabase/ci/auth-shim.sql and supabase/apply.sh have already run.
-- =====================================================================

\set ON_ERROR_STOP on

-- A second account to test against the one provision-user.sql created.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, reauthentication_token, phone_change,
  phone_change_token
)
values (
  '00000000-0000-0000-0000-000000000000',
  '22222222-2222-2222-2222-222222222222',
  'authenticated', 'authenticated', 'intruder@example.test',
  crypt('irrelevant', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  now(), now(), '', '', '', '', '', '', '', ''
)
on conflict (id) do nothing;

do $$
declare
  owner_id     uuid;
  intruder_id  uuid := '22222222-2222-2222-2222-222222222222';
  owner_jobs   int;
  seen         int;
  affected     int;
  blocked      boolean;
begin
  select id into owner_id from auth.users where id <> intruder_id limit 1;
  if owner_id is null then
    raise exception 'No owner account found — provision-user.sql did not run';
  end if;

  ----------------------------------------------------------------------
  -- The owner can see their own rows.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);

  select count(*) into owner_jobs from public.jobs;
  if owner_jobs = 0 then
    raise exception 'Owner sees no jobs — run with SEED_DEMO_DATA=true';
  end if;
  raise notice 'owner sees % job(s)', owner_jobs;

  ----------------------------------------------------------------------
  -- A different account sees none of them.
  ----------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', intruder_id::text, true);

  select count(*) into seen from public.jobs;
  if seen <> 0 then
    raise exception 'LEAK: another account can read % job(s)', seen;
  end if;

  select count(*) into seen from public.customers;
  if seen <> 0 then
    raise exception 'LEAK: another account can read % customer(s)', seen;
  end if;
  raise notice 'other account sees nothing';

  ----------------------------------------------------------------------
  -- ...cannot forge a row belonging to the owner...
  ----------------------------------------------------------------------
  blocked := false;
  begin
    insert into public.customers (user_id, name) values (owner_id, 'Forged');
  exception
    when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: another account inserted a row owned by someone else';
  end if;
  raise notice 'forged insert rejected';

  ----------------------------------------------------------------------
  -- ...and cannot modify or delete them.
  ----------------------------------------------------------------------
  update public.jobs set amount = 1;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'LEAK: another account updated % row(s)', affected;
  end if;

  delete from public.jobs;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'LEAK: another account deleted % row(s)', affected;
  end if;
  raise notice 'update and delete affected nothing';

  ----------------------------------------------------------------------
  -- The owner's data survived all of that untouched.
  ----------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  select count(*) into seen from public.jobs;
  if seen <> owner_jobs then
    raise exception 'Owner had % job(s), now has %', owner_jobs, seen;
  end if;

  reset role;
  raise notice 'row-level security holds: % job(s) intact', seen;
end $$;

-- Constraints the app depends on, checked as the table owner.
do $$
declare
  rejected boolean;
begin
  rejected := false;
  begin
    insert into public.jobs (user_id, customer_id, hours)
    select user_id, id, -1 from public.customers limit 1;
  exception
    when check_violation then rejected := true;
  end;
  if not rejected then
    raise exception 'Negative hours were accepted';
  end if;

  rejected := false;
  begin
    insert into public.customers (user_id, name)
    select user_id, upper(name) from public.customers limit 1;
  exception
    when unique_violation then rejected := true;
  end;
  if not rejected then
    raise exception 'A duplicate customer name was accepted';
  end if;

  raise notice 'check and uniqueness constraints hold';
end $$;
