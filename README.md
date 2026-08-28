# Work Log Tracker

A job log for people who bill by the hour and get paid late. Log the date,
the customer, the hours, what you charged, where it was and what you did —
the app keeps the running totals and, above all, keeps **unpaid work in
your face until it is paid**.

Built as a Next.js app on a Supabase Postgres database, ready to deploy on
Vercel.

---

## What it does

**Every job you log carries**

| Field | Notes |
| --- | --- |
| Date of work | Plain calendar date — no timezone weirdness |
| Customer | Type a name; existing customers are matched, new ones created |
| Hours | Accepts `7.5`, `7:30`, `7h 30m`, `45m` |
| Amount charged | Accepts `450` or `$1,250.00` |
| Paid / unpaid | With the date it was paid |
| Job address | Where the work happened |
| Description | What you actually did |

Only the date and the customer are ever required. If you would rather the
app insisted on more than that, turn the rules on under **Settings → What a
job must have**.

**Totals it works out for you**

- Hours logged, money billed, money collected, money still owed
- Average hours per job and average dollars-per-hour (billed ÷ hours)
- Per-customer lifetime totals and current balance
- Everything recalculates against whatever filters you have applied, so
  any slice of the log gets its own maths

**Getting paid**

- Unpaid jobs float to the top of every list by default (toggleable)
- A dedicated **Money owed** screen groups outstanding work by customer,
  biggest debt first, with phone and email right there
- Debt is aged into under-30 / 30–59 / 60–89 / 90+ day buckets
- Jobs older than 30 days and still unpaid get an age flag
- **Settle up** marks everything outstanding for one customer as paid

**Organisation**

- Weekly, monthly and yearly reports with a billed-vs-collected split bar
- Filter by search text, paid status, customer, named date range or exact
  dates
- Sort by job date, customer name, amount, hours or entry order, in either
  direction — click a column header or use the dropdown

**What the work cost you**

- An **Expenses** screen for materials, shop supplies, tools, dump fees,
  subcontractors, insurance, phone — 24 categories in all
- Mileage is logged in miles and converted to money at your saved rate, so
  every total can just add up dollars without special-casing it
- Mark an expense **billable** when you fronted materials for a customer,
  and tick it off when they pay you back
- Attach an expense to a job to see what you actually cleared on that job,
  not just what you invoiced

**Taxes**

- A **Taxes** screen per year: money collected, business expenses, net
  profit, and a rough set-aside figure
- Spending is grouped by the Schedule C line it belongs to, so the totals
  are already in the shape the form asks for
- Warns if you have logged both mileage and gas in the same year — those
  are two ways of claiming the same truck, and using both counts the same
  driving twice
- Bookkeeping, not tax advice: it adds up what you logged and sorts it,
  and the set-aside number is a rule of thumb rather than a calculation of
  what you owe

**Photos**

- Job photos and receipt photos, taken straight from your phone
- Shrunk in the browser before upload — a 12 MB camera shot becomes about
  1 MB, which matters when you are on site with one bar of signal
- Stored in a private bucket and shown through short-lived signed links,
  so there is no permanent public URL for any of them

**Tidying up**

- Optional auto-delete: customers who go quiet for a week, a month or a
  year get moved to the Trash on their own
- **Pin** anyone you want kept forever, or set a different rule for one
  customer
- It will never touch someone who owes you money, however old the debt
- Archiving is not deleting: their jobs stay in the log and keep counting
  towards every total, so no year-end or tax figure ever changes
- Settings shows you exactly who would be archived before anything
  happens, and the Trash lets you put them back
- A customer with job history can never be deleted for good from the
  Trash — the app keeps it rather than cascade-deleting invoices

**Accounts, if more than one person uses it**

- One account is the **administrator** — the one `supabase/provision-user.sql`
  creates. It gets an **Accounts** screen nobody else can see
- From there it can add a sign-in for someone else, rename any account,
  set any account's password, and delete an account outright
- Everything stays separate: a new account starts empty and sees none of
  the administrator's jobs, customers, expenses or photos, and the
  administrator sees none of theirs. That separation is row-level security
  in the database, not a filter in the app
- Accounts created this way cannot reach the Accounts screen, and cannot
  make themselves administrators — the table that grants it has no INSERT
  policy at all, so the API refuses it to everyone including the
  administrator. The only way to appoint one is to run
  `provision-user.sql` against the database
- Deleting an account deletes everything it recorded, so the screen shows
  the row counts first and makes you type the username back
- Passwords are shown in full while you set them, because there is no
  reset-by-email path — hand it over there and then; afterwards it is a
  bcrypt hash nobody can read back
- None of this uses a service-role key. The management functions run in
  the database under the caller's own session, and refuse anyone who is
  not the administrator

**Making it fit how you work**

- A **Settings** screen where you can insist a job has an address, a
  description, hours or an amount before it will save
- All of those are off to begin with, so nothing changes until you ask,
  and jobs you have already logged are left editable either way
- Set your usual hourly rate and the amount fills itself in from the hours
  you type — until you type over it, after which it stays yours

**The feel of it**

- Staggered entrances, a navigation progress bar, count-up totals and
  growing report bars — all CSS transforms and opacity, so they run on the
  compositor and never block scrolling
- Shape-matched loading skeletons on every route, so moving between tabs
  never flashes a blank page or shifts the layout when data lands
- Light and dark themes, remembered per device and applied before first
  paint so there is no flash of the wrong one
- Full `prefers-reduced-motion` support: entrance animations are defined
  only inside `prefers-reduced-motion: no-preference`, so the page is
  legible with motion switched off and can never be left invisible by an
  animation that did not run

---

---

## The Android app

`WorkLog.apk` in this folder is the app. Copy it to the phone, open it, and
allow installing from unknown sources when Android asks.

It is a real installable app, not a shortcut to a website: every screen is
bundled inside the APK and served from the phone. There is no Next.js
server behind it any more and no web address to keep alive. It does still
need the internet, because your jobs, customers and expenses live in
Supabase — that is what lets the master account hand out logins and what
keeps one account's books away from another's.

**Rebuilding it**

```bash
npm install
npm run apk          # static export -> Capacitor -> signed release APK
```

The APK lands in `android/app/build/outputs/apk/release/app-release.apk`.
Copy it to the project root as `WorkLog.apk` to replace the one here.

Signing lives in `android/keystore.properties` and
`android/worklog-release.keystore`, neither of which is committed — this
repository is public. **Keep a backup of that keystore.** Android refuses
an update signed with a different key, so losing it means every phone has
to uninstall and reinstall rather than update.

**How it differs from the web build it replaces**

- Everything runs in the browser engine on the phone. There are no server
  components, no server actions and no middleware — the app talks straight
  to Supabase, and row-level security is what protects the data, exactly
  as it did before
- Sign-in is kept on the device by `supabase-js`, so the app stays signed
  in between shifts
- Job, customer and expense screens address a record by query string
  (`/jobs/edit/?id=…`) rather than a path segment, because a bundled app
  has no server to generate a page per record

---

## Setting up the database

You need two free accounts: [Supabase](https://supabase.com) for the
database and [Vercel](https://vercel.com) for the hosting.

### 1. Create the Supabase project

1. Supabase → **New project**. Pick a region near you and save the
   database password somewhere.
2. Wait for it to finish provisioning (a minute or two).

### 2. Run the SQL

**Fastest route:** open [`supabase/setup-all.sql`](supabase/setup-all.sql),
copy the whole file, and paste it into Supabase → **SQL Editor → New query
→ Run**. That single file creates the tables and the sign-in account in one
go. It is generated from the two files below, so it can never drift from
them.

Prefer to run them separately?

#### Option B: the two files separately

**Schema first.**

1. In your project, open **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql)
   and hit **Run**.

That creates the `customers` and `jobs` tables, their indexes, the
`updated_at` and `paid_date` triggers, and the row-level security policies
that keep your log private to your account. It is safe to re-run.

### 3. Grab your API credentials

**Project Settings → API**, and copy:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**Used the Supabase↔Vercel integration instead?** It creates variables
under a prefix of your choosing, and the app accepts those too — nothing to
rename. It checks, in order:

| | Names accepted |
| --- | --- |
| URL | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_log_SUPABASE_URL`, `SUPABASE_URL`, `log_SUPABASE_URL` |
| Key | `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_log_SUPABASE_ANON_KEY`, `log_SUPABASE_ANON_KEY`, `SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `log_SUPABASE_PUBLISHABLE_KEY` |

The first one set wins, and the setup screen tells you which it used. For a
prefix not on that list, add it to `URL_CANDIDATES` / `KEY_CANDIDATES` in
`src/lib/env.ts` — or just add a standard-named variable alongside.

Note the key does **not** need a `NEXT_PUBLIC_` prefix. The credentials are
resolved on the server and handed to the sign-in form as props, so a
server-only name like `log_SUPABASE_ANON_KEY` works fine.

The anon key is meant to be public — row-level security, not key secrecy,
is what protects your data. Never put the `service_role` key in this app.

### 4. Deploy to Vercel

1. Vercel → **Add New → Project**, and import this repository.
2. Leave the framework preset as **Next.js**; the defaults are correct.
3. Under **Environment Variables**, add both values from step 3.
4. **Deploy**.

Until those two variables are set, the app boots and shows a setup screen
rather than crashing — so a deploy before step 3 is harmless. After adding
them, redeploy.

### 5. Point Supabase auth at your domain

**Authentication → URL Configuration**:

- **Site URL** → your Vercel domain, e.g. `https://your-app.vercel.app`
- **Redirect URLs** → add `https://your-app.vercel.app/auth/callback`

Without this, confirmation emails link back to `localhost`.

### 6. Your login

**The quickest way: let GitHub Actions do it.** The sandbox this repo was
built in cannot reach Supabase, but a GitHub Actions runner can.

1. In Supabase → **Project Settings → Database → Connection string → URI**,
   copy the **direct** connection string (port **5432**). Not the pooled one
   on 6543 — that runs in transaction mode, which is not reliable for DDL.
2. In GitHub → **Settings → Secrets and variables → Actions → New
   repository secret**, name it `SUPABASE_DB_URL` and paste that string.
3. Go to **Actions → Database setup → Run workflow**. Leave the defaults, or
   tick *seed_demo_data* to get a few sample jobs.

The job applies the schema, creates the login, then verifies the result —
tables, RLS, policies, triggers, indexes and the account — and fails loudly
if any of it is missing. It is safe to re-run; that is also how you reset
the password.

The password never enters the repository: it lives in the encrypted secret,
GitHub masks it in logs, and `supabase/apply.sh` never echoes it.

**Or do it by hand** if you would rather not add a secret:

Run [`supabase/provision-user.sql`](supabase/provision-user.sql) in the SQL
Editor. It creates the account directly in the database — already
confirmed, so there is no email to click.

The username and password are set at the top of that file; edit them before
running it if you want something different:

```sql
v_username text := 'your-username';
v_password text := 'a-long-random-password';
```

Re-running the script resets the password rather than failing, which is how
you change it later.

> **Change the password.** The value committed in that file is a starter
> credential so the app works the moment it is deployed. It lives in version
> control, so it is not a secret — anyone who can read this repository can
> read it. Set your own and re-run the script.

**There is deliberately no public signup form.** A deployment lives on a
public URL, and a signup form on it would let anyone create an account in
your database. Accounts come from this script instead.

> **How the username works.** Supabase Auth identifies people by email, so
> the app maps `casey` to `casey@worklogtracker.app` behind the scenes.
> Nothing is ever sent to that address; it is only an identifier. The
> domain is set by `NEXT_PUBLIC_USERNAME_DOMAIN` and must match the
> `v_domain` in the script.

### 7. Optional: sample data

To see the screens populated before you have logged anything real, run
[`supabase/seed.sql`](supabase/seed.sql) in the SQL Editor *after* signing
up. It attaches a handful of jobs to your account. Delete them whenever.

---

## The tutorial

[`docs/tutorial.html`](docs/tutorial.html) is a standalone field guide —
open it in any browser. It covers logging a job, chasing unpaid work, what
each screen answers, and how every total is derived, with diagrams of the
job lifecycle and where the numbers come from.

## Running it locally

```bash
npm install
cp .env.example .env.local     # then fill in your Supabase URL and anon key
npm run dev
```

Open http://localhost:3000. Add `http://localhost:3000/auth/callback` to
your Supabase redirect URLs if you want email confirmation to work locally.

Other scripts:

```bash
npm run build      # production build
npm run typecheck  # tsc --noEmit
npm run lint       # next lint
```

---

## How it is put together

```
src/
├── app/
│   ├── (app)/              Signed-in pages — dashboard, jobs, owed, reports, customers, accounts
│   ├── actions/            Server actions: create/update/delete jobs, customers and accounts
│   ├── auth/               OAuth-code callback and sign-out routes
│   └── login/              Sign in / sign up
├── components/             UI — job table, filter bar, forms, nav, primitives
└── lib/
    ├── dates.ts            Calendar-date maths (weeks, months, years, ageing)
    ├── stats.ts            Every total, average and balance in the app
    ├── queries.ts          Server-side reads from Supabase
    ├── parse.ts            Lenient hours/money input parsing
    └── supabase/           Browser, server and middleware clients
supabase/
├── schema.sql              Tables, indexes, triggers, RLS policies, admin functions
├── provision-user.sql      Creates the administrator account
├── setup-all.sql           The two above in one paste (generated)
├── ci/                     Isolation and admin-permission tests run in CI
└── seed.sql                Optional sample data
```

A few decisions worth knowing about:

**One source of truth for numbers.** Every figure on every screen comes out
of `src/lib/stats.ts`. The dashboard, the reports table and a customer's
page cannot drift apart, because they call the same `summarize()`.

**Dates are strings, not timestamps.** Job dates are Postgres `date`
values, handled in the app as `YYYY-MM-DD` strings and only ever turned
into `Date` objects with local components. A job worked on the 4th stays on
the 4th no matter what timezone the browser is in.

**Filtering in Postgres, ordering in the app.** Filters (status, customer,
date range, search) run as SQL. The final ordering is applied in the app so
that "unpaid first" and sorting by customer name stay correct across the
whole result set, not just the page you are looking at. A single view pulls
at most 2,000 matching rows; past that the UI tells you to narrow the date
range.

**Row-level security does the access control.** Both tables carry a
`user_id` and a policy of `auth.uid() = user_id`. Even holding the anon key,
nobody can read or write another account's rows.

**Managing accounts without a service-role key.** Creating and deleting
sign-ins normally means the GoTrue Admin API, which needs the service-role
key — a value that bypasses row-level security entirely, so one leak
exposes every row in the database. Instead, `schema.sql` defines
`admin_create_user`, `admin_set_username`, `admin_set_password` and
`admin_delete_user` as `SECURITY DEFINER` functions that write `auth.users`
and `auth.identities` the same way `provision-user.sql` does. Each one
opens with `require_app_admin()`, which raises unless the *caller's own
session* is in `public.app_admins` — so the app carries nothing but the
public anon key, and an ordinary account calling the endpoint directly gets
refused by the database rather than by the interface. `supabase/ci/admin-test.sql`
proves it: it signs in as an account the console created and asserts that
every one of those functions, and self-promotion into `app_admins`, is
denied.

**The forms work without JavaScript.** The filter bar is a plain GET form
and the paid/unpaid toggles are real form posts to server actions. The
client-side handlers only save a click.

---

## Things you might want to add later

The schema leaves room for these without a migration headache:

- **Partial payments** — add an `amount_paid numeric` to `jobs` and treat
  `paid` as `amount_paid >= amount`
- **Expenses / materials** — a second table keyed to `jobs.id`
- **Invoices** — group jobs by customer and date range and render a PDF
- **Mileage or a default hourly rate per customer** — extra columns on
  `customers`
