-- =====================================================================
-- Optional sample data
-- ---------------------------------------------------------------------
-- Run this AFTER schema.sql and AFTER you have signed up in the app, to
-- see the dashboard, reports and "money owed" screens with something in
-- them. Delete the rows whenever you like — nothing depends on them.
--
-- It attaches everything to the most recently created auth user. If you
-- have more than one account, replace the `select id from auth.users ...`
-- line with your own user id.
-- =====================================================================

do $$
declare
  uid uuid;
  c_miller uuid;
  c_ridge  uuid;
  c_ochoa  uuid;
begin
  select id into uid from auth.users order by created_at desc limit 1;
  if uid is null then
    raise exception 'No auth users found — sign up in the app first.';
  end if;

  insert into public.customers (user_id, name, phone, email, notes)
  values
    (uid, 'Dave Miller', '(555) 010-2233', 'dave@example.com', 'Gate code 4417. Friendly dog in the yard.'),
    (uid, 'Ridgeline Property Mgmt', '(555) 884-1200', 'ap@ridgeline.example', 'Pays net-30 by cheque.'),
    (uid, 'Sandra Ochoa', '(555) 447-9910', null, null)
  on conflict do nothing;

  select id into c_miller from public.customers where user_id = uid and name = 'Dave Miller';
  select id into c_ridge  from public.customers where user_id = uid and name = 'Ridgeline Property Mgmt';
  select id into c_ochoa  from public.customers where user_id = uid and name = 'Sandra Ochoa';

  insert into public.jobs
    (user_id, customer_id, job_date, hours, amount, paid, address, description)
  values
    (uid, c_miller, current_date - 2,  6.50,  780.00, false, '112 Elm St, Springfield',   'Replaced kitchen sink trap, cleared the main line, hauled off the old fixtures.'),
    (uid, c_ridge,  current_date - 3,  9.00, 1350.00, false, '400 Ridgeline Ave, Unit 3B', 'Turnover on 3B: two toilet rebuilds, new shutoffs under both vanities.'),
    (uid, c_ochoa,  current_date - 6,  3.00,  285.00, true,  '88 Foster Rd',               'Water heater thermostat swap and a full flush.'),
    (uid, c_miller, current_date - 9,  4.25,  510.00, true,  '112 Elm St, Springfield',    'Ran a new hose bib on the north wall.'),
    (uid, c_ridge,  current_date - 22, 7.50, 1125.00, false, '400 Ridgeline Ave, Unit 1A', 'Leak behind the laundry stack. Opened the wall, repiped, patched.'),
    (uid, c_ochoa,  current_date - 30, 5.00,  475.00, true,  '88 Foster Rd',               'Repiped the basement laundry lines.'),
    (uid, c_miller, current_date - 45, 8.00,  960.00, true,  '220 Cedar Ct',               'Full bathroom fixture set for the rental unit.'),
    (uid, c_ridge,  current_date - 84, 10.00, 1500.00, false, '400 Ridgeline Ave, Common',  'Boiler room pump swap, weekend call-out rate.');
end $$;
