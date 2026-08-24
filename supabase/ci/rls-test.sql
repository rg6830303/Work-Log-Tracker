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

-- =====================================================================
-- The tables added after the first release: expenses, media and
-- user_settings. A new table with RLS enabled but no policy reads as
-- empty rather than as an error, so "it returned nothing" is not proof of
-- anything — each one is written to as its owner first, then read as
-- somebody else.
-- =====================================================================
do $$
declare
  owner_id    uuid;
  intruder_id uuid := '22222222-2222-2222-2222-222222222222';
  a_job       uuid;
  seen        int;
  affected    int;
  blocked     boolean;
begin
  select id into owner_id from auth.users where id <> intruder_id limit 1;
  select id into a_job from public.jobs where user_id = owner_id limit 1;

  ----------------------------------------------------------------------
  -- As the owner: create one of each.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', owner_id::text, true);

  insert into public.expenses (user_id, job_id, expense_date, category, amount, vendor)
  values (owner_id, a_job, current_date, 'materials', 128.40, 'City Plumbing Supply');

  insert into public.media (user_id, job_id, storage_path, mime_type, size_bytes)
  values (owner_id, a_job, owner_id::text || '/' || a_job::text || '/test.jpg',
          'image/jpeg', 90000);

  insert into public.user_settings (user_id, customer_retention, require_address)
  values (owner_id, 'year', true)
  on conflict (user_id) do update set customer_retention = 'year';

  select count(*) into seen from public.expenses;
  if seen = 0 then
    raise exception 'Owner cannot see their own expense — the policy is too strict';
  end if;

  select count(*) into seen from public.user_settings;
  if seen <> 1 then
    raise exception 'Owner should see exactly 1 settings row, saw %', seen;
  end if;
  raise notice 'owner can read their own expenses, media and settings';

  ----------------------------------------------------------------------
  -- As somebody else: none of it is visible or writable.
  ----------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', intruder_id::text, true);

  select count(*) into seen from public.expenses;
  if seen <> 0 then
    raise exception 'LEAK: another account can read % expense(s)', seen;
  end if;

  select count(*) into seen from public.media;
  if seen <> 0 then
    raise exception 'LEAK: another account can read % photo(s)', seen;
  end if;

  select count(*) into seen from public.user_settings;
  if seen <> 0 then
    raise exception 'LEAK: another account can read % settings row(s)', seen;
  end if;

  update public.expenses set amount = 1;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'LEAK: another account updated % expense(s)', affected;
  end if;

  delete from public.media;
  get diagnostics affected = row_count;
  if affected <> 0 then
    raise exception 'LEAK: another account deleted % photo(s)', affected;
  end if;

  blocked := false;
  begin
    insert into public.expenses (user_id, expense_date, category, amount)
    values (owner_id, current_date, 'tools', 999);
  exception
    when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: another account inserted an expense owned by someone else';
  end if;

  reset role;
  raise notice 'expenses, media and settings are private to their owner';
end $$;

-- ---------------------------------------------------------------------
-- Constraints and behaviour the app leans on.
-- ---------------------------------------------------------------------
do $$
declare
  owner_id uuid;
  a_job    uuid;
  rejected boolean;
  archived int;
  still    int;
begin
  select id into owner_id from auth.users
    where id <> '22222222-2222-2222-2222-222222222222' limit 1;
  select id into a_job from public.jobs where user_id = owner_id limit 1;

  -- A photo must hang off exactly one thing, never both and never neither.
  rejected := false;
  begin
    insert into public.media (user_id, storage_path) values (owner_id, 'x/y/none.jpg');
  exception when check_violation then rejected := true;
  end;
  if not rejected then
    raise exception 'A photo attached to nothing was accepted';
  end if;

  rejected := false;
  begin
    insert into public.media (user_id, job_id, expense_id, storage_path)
    select owner_id, a_job, e.id, 'x/y/both.jpg' from public.expenses e limit 1;
  exception when check_violation then rejected := true;
  end;
  if not rejected then
    raise exception 'A photo attached to both a job and an expense was accepted';
  end if;

  -- An unknown category must not be storable.
  rejected := false;
  begin
    insert into public.expenses (user_id, expense_date, category, amount)
    values (owner_id, current_date, 'not-a-real-category', 10);
  exception when check_violation then rejected := true;
  end;
  if not rejected then
    raise exception 'An unknown expense category was accepted';
  end if;

  raise notice 'expense and media constraints hold';

  ----------------------------------------------------------------------
  -- The whole point of the auto-delete design: archiving a customer must
  -- never remove their jobs. This is the assertion that would catch a
  -- future change turning the soft delete back into a real one.
  ----------------------------------------------------------------------
  select count(*) into still from public.jobs where user_id = owner_id;

  update public.customers set deleted_at = now()
   where user_id = owner_id
     and id = (select customer_id from public.jobs where user_id = owner_id limit 1);
  get diagnostics archived = row_count;

  if archived = 0 then
    raise exception 'Could not archive a customer for the test';
  end if;

  if (select count(*) from public.jobs where user_id = owner_id) <> still then
    raise exception 'Archiving a customer destroyed job history — % jobs became %',
      still, (select count(*) from public.jobs where user_id = owner_id);
  end if;

  -- ...and the name is free to use again while the old one sits in Trash.
  insert into public.customers (user_id, name)
  select owner_id, c.name from public.customers c
   where c.user_id = owner_id and c.deleted_at is not null limit 1;

  raise notice 'archiving keeps job history intact and frees the name';

  -- Put it back so the rest of the suite sees the seeded state.
  delete from public.customers where user_id = owner_id and deleted_at is null
    and id not in (select customer_id from public.jobs);
  update public.customers set deleted_at = null where user_id = owner_id;
end $$;
