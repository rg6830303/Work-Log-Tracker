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
-- an email address (`<username>@worklogtracker.app`) because Supabase Auth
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
