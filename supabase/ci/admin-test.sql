-- =====================================================================
-- CI only. Proves the account-management functions do what the admin
-- console claims, and — more importantly — that they refuse everything
-- when the caller is not an administrator.
--
-- Everything runs as the `authenticated` role with a JWT subject claim
-- set, which is exactly how PostgREST executes a request on Supabase. The
-- functions are SECURITY DEFINER, so the only thing standing between an
-- ordinary account and someone else's password is the require_app_admin()
-- gate inside each one. That gate is what this file exists to test.
--
-- Assumes supabase/ci/auth-shim.sql and supabase/apply.sh have already
-- run. Cleans up after itself so the database is left as it was found.
-- =====================================================================

\set ON_ERROR_STOP on

do $$
declare
  admin_id    uuid;
  admin_name  text;
  mike_id     uuid;
  other_id    uuid;
  ok          boolean;
  blocked     boolean;
  seen        int;
  n           int;
begin
  select a.user_id, u.raw_user_meta_data ->> 'username'
    into admin_id, admin_name
    from public.app_admins a
    join auth.users u on u.id = a.user_id
   limit 1;

  if admin_id is null then
    raise exception 'No administrator found — provision-user.sql did not run';
  end if;

  ----------------------------------------------------------------------
  -- The administrator can create an account.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  if not public.is_app_admin() then
    raise exception 'FAIL: the provisioned account is not recognised as an administrator';
  end if;

  mike_id := public.admin_create_user('Mike', 'first-password-1');

  reset role;

  select count(*) into seen
    from auth.users u
   where u.id = mike_id
     and u.email = 'mike@worklogtracker.app'
     and u.email_confirmed_at is not null
     and u.raw_user_meta_data ->> 'username' = 'Mike';
  if seen <> 1 then
    raise exception 'FAIL: created account is missing or malformed';
  end if;

  -- Without this row GoTrue refuses the password grant, and the failure
  -- looks exactly like a wrong password.
  select count(*) into seen
    from auth.identities i
   where i.user_id = mike_id and i.provider = 'email'
     and i.identity_data ->> 'email' = 'mike@worklogtracker.app';
  if seen <> 1 then
    raise exception 'FAIL: created account has no email identity row';
  end if;

  -- The password has to survive the same bcrypt comparison GoTrue makes.
  select (encrypted_password = crypt('first-password-1', encrypted_password))
    into ok from auth.users where id = mike_id;
  if not ok then
    raise exception 'FAIL: the password set at creation does not validate';
  end if;

  select (encrypted_password = crypt('not-the-password', encrypted_password))
    into ok from auth.users where id = mike_id;
  if ok then
    raise exception 'FAIL: a wrong password validates';
  end if;

  raise notice 'ok  administrator created an account that can sign in';

  ----------------------------------------------------------------------
  -- The account it created is NOT an administrator, and every one of the
  -- management functions refuses it.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', mike_id::text, true);

  if public.is_app_admin() then
    raise exception 'FAIL: a created account reports itself as an administrator';
  end if;

  blocked := false;
  begin
    perform public.admin_list_users();
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: a non-administrator can list every account';
  end if;

  blocked := false;
  begin
    perform public.admin_create_user('Sneaky', 'password-123');
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: a non-administrator can create accounts';
  end if;

  blocked := false;
  begin
    perform public.admin_set_password(admin_id, 'password-123');
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: a non-administrator can reset the administrator password';
  end if;

  blocked := false;
  begin
    perform public.admin_set_username(admin_id, 'stolen');
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: a non-administrator can rename the administrator';
  end if;

  blocked := false;
  begin
    perform public.admin_delete_user(admin_id);
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: a non-administrator can delete the administrator';
  end if;

  raise notice 'ok  every management function refuses a non-administrator';

  ----------------------------------------------------------------------
  -- And it cannot promote itself, because app_admins has no INSERT policy.
  ----------------------------------------------------------------------
  blocked := false;
  begin
    insert into public.app_admins (user_id) values (mike_id);
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'LEAK: an ordinary account can make itself an administrator';
  end if;

  -- It also must not be able to read who the administrators are.
  select count(*) into seen from public.app_admins;
  if seen <> 0 then
    raise exception 'LEAK: a non-administrator can see % administrator row(s)', seen;
  end if;

  raise notice 'ok  administrator rights cannot be granted through the API';

  ----------------------------------------------------------------------
  -- Back as the administrator: renaming moves every piece together.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  perform public.admin_set_username(mike_id, 'Mikey');
  reset role;

  select count(*) into seen
    from auth.users u
   where u.id = mike_id
     and u.email = 'mikey@worklogtracker.app'
     and u.raw_user_meta_data ->> 'username' = 'Mikey';
  if seen <> 1 then
    raise exception 'FAIL: rename did not update the account';
  end if;

  -- The identity row carries its own copy of the address. Leave it behind
  -- and sign-in breaks in a way that is very hard to see.
  select count(*) into seen
    from auth.identities i
   where i.user_id = mike_id
     and i.identity_data ->> 'email' = 'mikey@worklogtracker.app';
  if seen <> 1 then
    raise exception 'FAIL: rename did not update the identity row';
  end if;

  raise notice 'ok  rename moves the email, the metadata and the identity together';

  ----------------------------------------------------------------------
  -- Setting a password replaces the old one.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform public.admin_set_password(mike_id, 'second-password-2');
  reset role;

  select (encrypted_password = crypt('second-password-2', encrypted_password))
    into ok from auth.users where id = mike_id;
  if not ok then
    raise exception 'FAIL: the new password does not validate';
  end if;

  select (encrypted_password = crypt('first-password-1', encrypted_password))
    into ok from auth.users where id = mike_id;
  if ok then
    raise exception 'FAIL: the old password still validates after a reset';
  end if;

  raise notice 'ok  a password reset replaces the old password';

  ----------------------------------------------------------------------
  -- Input the console should reject before it reaches the database.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  blocked := false;
  begin
    perform public.admin_create_user('Mikey', 'password-123');
  exception when unique_violation then blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: a duplicate username was accepted';
  end if;

  blocked := false;
  begin
    perform public.admin_create_user('has a space', 'password-123');
  exception when invalid_parameter_value then blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: an invalid username was accepted';
  end if;

  blocked := false;
  begin
    perform public.admin_create_user('someone@example.com', 'password-123');
  exception when invalid_parameter_value then blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: an email address was accepted as a username';
  end if;

  blocked := false;
  begin
    perform public.admin_create_user('Shorty', 'short');
  exception when invalid_parameter_value then blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: a password under 8 characters was accepted';
  end if;

  raise notice 'ok  duplicate, malformed and weak input is rejected';

  ----------------------------------------------------------------------
  -- The administrator cannot delete itself, or any other administrator.
  -- Both paths matter: losing the last administrator makes the console
  -- unreachable with no way back in through the app.
  ----------------------------------------------------------------------
  blocked := false;
  begin
    perform public.admin_delete_user(admin_id);
  exception when insufficient_privilege then blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL: the administrator deleted its own account';
  end if;

  -- Reading auth.users directly needs the superuser back: `authenticated`
  -- has no grant on it, which is the whole reason these functions are
  -- SECURITY DEFINER in the first place.
  reset role;
  if not exists (select 1 from auth.users where id = admin_id) then
    raise exception 'FAIL: the administrator account is gone';
  end if;

  raise notice 'ok  the administrator account cannot be deleted';

  ----------------------------------------------------------------------
  -- The listing shows both accounts, with the row counts the console uses
  -- to warn about what a delete would destroy.
  ----------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);

  select count(*) into n from public.admin_list_users();
  if n < 2 then
    raise exception 'FAIL: the listing returned % account(s), expected at least 2', n;
  end if;

  select count(*) into seen from public.admin_list_users()
   where id = admin_id and is_admin and username = admin_name;
  if seen <> 1 then
    raise exception 'FAIL: the listing does not mark the administrator correctly';
  end if;

  select count(*) into seen from public.admin_list_users()
   where id = mike_id and not is_admin and username = 'Mikey';
  if seen <> 1 then
    raise exception 'FAIL: the listing does not show the created account correctly';
  end if;

  raise notice 'ok  the listing reports each account and who is the administrator';

  ----------------------------------------------------------------------
  -- Deleting an account really does take its work with it. This is the
  -- behaviour the console warns about, so it had better be true.
  ----------------------------------------------------------------------
  reset role;
  insert into public.customers (user_id, name)
  values (mike_id, 'Someone')
  returning id into other_id;

  insert into public.jobs (user_id, customer_id, job_date, amount, hours)
  values (mike_id, other_id, current_date, 100, 2),
         (mike_id, other_id, current_date, 200, 3);

  select count(*) into seen from public.jobs where user_id = mike_id;
  if seen <> 2 then
    raise exception 'FAIL: could not set up the cascade test';
  end if;

  set local role authenticated;
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform public.admin_delete_user(mike_id);
  reset role;

  if exists (select 1 from auth.users where id = mike_id) then
    raise exception 'FAIL: the deleted account still exists';
  end if;

  select count(*) into seen from public.jobs where user_id = mike_id;
  if seen <> 0 then
    raise exception 'FAIL: % job(s) survived the account being deleted', seen;
  end if;

  select count(*) into seen from public.customers where user_id = mike_id;
  if seen <> 0 then
    raise exception 'FAIL: % customer(s) survived the account being deleted', seen;
  end if;

  if exists (select 1 from auth.identities where user_id = mike_id) then
    raise exception 'FAIL: the identity row survived the account being deleted';
  end if;

  raise notice 'ok  deleting an account removes its jobs, customers and identity';

  ----------------------------------------------------------------------
  -- Left as found: one administrator, no leftovers.
  ----------------------------------------------------------------------
  select count(*) into seen from public.app_admins;
  if seen <> 1 then
    raise exception 'FAIL: expected exactly one administrator at the end, found %', seen;
  end if;

  raise notice 'PASS: account administration behaves';
end $$;
