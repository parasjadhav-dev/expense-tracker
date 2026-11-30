# Expense Tracker

A budget-focused expense tracker built with Next.js, TypeScript, Prisma and PostgreSQL.
Set category budgets, get overspend alerts, and see your daily safe-to-spend amount.

> **Status: Weeks 1 and 2 complete, Week 3 nearly done.** Accounts (with password reset by email),
> expense management with search, sorting and paging, custom categories, budgets with alerts and
> safe-to-spend, recurring expenses, a dashboard with charts and a month selector, CSV import,
> multi-currency display, dark mode, an installable PWA and a phone-first layout all work, backed by
> Vitest unit tests. Deployment is still to come.
> See [Progress](#progress) for exactly what is and is not built.

## Screenshots

| Dashboard (light) | Dashboard (dark) |
|---|---|
| ![Dashboard in light mode](docs/screenshots/dashboard-light.png) | ![Dashboard in dark mode](docs/screenshots/dashboard-dark.png) |

| Budgets and alerts | CSV import review |
|---|---|
| ![Budgets page](docs/screenshots/budgets.png) | ![CSV import preview](docs/screenshots/import-preview.png) |

| Expenses | Recurring expenses |
|---|---|
| ![Expenses list](docs/screenshots/expenses.png) | ![Recurring expenses](docs/screenshots/recurring.png) |

| Phone (light) | Phone (dark) |
|---|---|
| <img src="docs/screenshots/dashboard-mobile-light.png" width="260" alt="Dashboard on a phone, light"> | <img src="docs/screenshots/dashboard-mobile-dark.png" width="260" alt="Dashboard on a phone, dark"> |

The data shown is a demo account, not real spending.

## Progress

| Phase | Scope | Status |
|---|---|---|
| Week 1: Foundation | Sign-up, login/logout, protected routes, responsive layout, add / list / filter / edit / delete expenses | **Done** |
| Week 2: Budgets and dashboard | Monthly and per-category budgets, progress bars, overspend alerts, safe-to-spend per day, summary cards, charts | **Done:** budgets, progress bars, alerts, safe-to-spend, the summary cards, both charts (category breakdown, six-month trend), the dashboard month selector (`?month=YYYY-MM`), and empty, loading and error states |
| Week 3: Import, tests, deploy | CSV import with auto-categorisation, Vitest unit tests, Vercel deployment | **In progress:** CSV import (parsing, auto-categorisation, review and fix, duplicate detection), recurring expenses and Vitest unit tests are done; deployment is not |
| Final: Polish | Screenshots, live link, README finish | Not started |

### What works today

- **Interface:** a public landing page, split-screen login and sign-up, an app shell with a sidebar (mobile menu on phones), a dashboard with a two-column chart grid plus recent expenses and budget status, expense forms next to a list of recent expenses, loading skeletons and a styled 404. Logged-in visitors to `/` go straight to the dashboard.
- **Empty, loading and error states:** every page has an empty state that says what is missing and offers the next step; loading skeletons keep the page's shape while data streams in; if the database is unavailable a page shows a "Something went wrong" card with Try again (the sidebar stays), and a failed save shows a message and keeps what was typed. Error details are logged on the server and never shown.
- **CSV import** (`/expenses/import`, from the Expenses page): upload a bank or UPI statement and review it before anything is saved.
  - Parsing (papaparse) finds the header row, handles Debit/Credit columns or one Amount column (with a Dr/Cr type, a minus sign or a Dr/Cr suffix), and reads dates like 2026-11-09, 09/11/2026 (day first) and 9-Nov-2026. Money-in rows are ignored; rows it cannot read are listed with the reason.
  - Categories are suggested from the description with keyword rules (Swiggy is Food, Uber is Travel, and so on), matched to your own category names; anything unmatched goes to "Other", or you choose one.
  - The preview lets you change any category, untick rows, or set a category for all selected rows.
  - Long statements can be narrowed to "To check" (descriptions no keyword rule recognised) or "Already added" rows; Select all, Select none and the category menu then apply only to the rows shown. On a phone, tap a cut-off description to read all of it.
  - Rows with the same date, amount and description as an existing expense are marked "Already added" and left out, so importing the same file twice adds nothing. A genuine repeat purchase in one file is kept. The server checks again when you confirm.
  - Limits: 800 KB and 2,000 rows per file. A sample file is at `public/sample-statement.csv`.
- **Accounts:** email and password sign-up (Zod validation, bcrypt hashing), login and logout with Auth.js, sessions that survive a reload.
- **Protected routes:** `/dashboard`, `/expenses/*` and `/budgets` redirect logged-out visitors to the login page and back again afterwards. Logged-in users are kept out of the login and sign-up pages.
- **Expenses:**
  - add, edit and delete (delete asks for confirmation);
  - list filtered by month and category, with the count and total for the filter;
  - search by note, category name or exact amount, sort by date or amount, and 25 expenses per page (the count and total cover every match, not only the page);
  - amounts entered in your chosen currency (rupees by default), stored as whole minor units (paise, cents...);
  - 9 default categories created for every new account.
- **Custom categories** (Account page): add your own, rename them (their expenses keep following), or delete them. Deleting a category that is in use moves its expenses and recurring items to another category you choose, and removes its monthly budgets. Names are unique ignoring case, up to 30 characters, with a limit of 50 categories, and you always keep at least one.
- **Budgets** (`/budgets`, one month at a time):
  - an overall monthly budget and a limit per category (a blank field means no limit);
  - progress bars per budget: green below 80%, amber from 80%, red at 100% and over;
  - warning banners from 80%, and red banners when a budget is used up or exceeded, also shown on the dashboard;
  - **safe to spend per day:** what is left of the overall budget divided by the days left in the month, counting today and rounded down to the paisa.
- **Dashboard** (current month): the budget alerts plus three summary cards:
  - spent this month, with the share of the overall budget used;
  - remaining of the overall budget (shown in red and negative when overspent);
  - safe to spend per day.
- **Spending by category** chart on the dashboard: ranked horizontal bars (Recharts), largest first,
  with each amount at the bar tip, a hover tooltip, and a "View as table" toggle listing every
  category with its exact share. With more than 8 categories the smallest are grouped as "All other".
- **Monthly spending** trend chart on the dashboard: a line with an area wash for the last six
  months (the current month and the five before it, in your time zone). Months with no spending
  show as zero. The current month is month-to-date, so its marker is hollow and its tooltip says
  "so far". The latest month and the peak are labelled; the y axis uses clean round ticks; and a
  "View as table" toggle lists every month with its exact total.
- **Responsive layout:** sidebar on laptop widths, top bar with a menu on phones.

### Not built yet

- Deployment to Vercel and a live link.
- Google login.
- Tests for screens and database writes. `npm test` runs unit tests for the pure logic: money handling, the budget helpers, "today" and "this month" in different time zones, the categorisation rules, CSV parsing, the password rules, the rate-limit rules, the reset-link helpers, the email wording, currency formatting, the import filter, expense search, sorting and paging, category names and the PWA manifest and icons. Screens and database writes were checked with browser-driven scripts that are not part of the repo.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, Cache Components) and TypeScript |
| Database | PostgreSQL (Neon) |
| ORM | Prisma 7 with the `pg` driver adapter |
| Auth | Auth.js (`next-auth` v5 beta), credentials provider, JWT sessions |
| Validation | Zod 4 |
| UI | Tailwind CSS 4, Base UI, lucide-react, Inter font |
| Charts | Recharts |
| Tests | Vitest (unit tests for the pure logic in `lib/`) |
| Email | Nodemailer (SMTP) or Resend |
| Hosting (planned) | Vercel |

## Getting started

You need Node.js 20 or newer and a PostgreSQL database (a free [Neon](https://neon.tech) database works).

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then fill in the values below
npx prisma migrate deploy   # create the tables
npx prisma db seed          # optional: demo user and categories (local use only)
npm run dev                 # http://localhost:3000
```

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. Use `sslmode=verify-full`. |
| `AUTH_SECRET` | Signs session cookies. Generate one with `openssl rand -base64 32`. |
| `AUTH_URL` | Public URL of the app. `http://localhost:3000` locally; the live URL when deployed. |
| `SMTP_USER`, `SMTP_PASSWORD` | Forgot-password and welcome emails through any SMTP account. A free Gmail account works: turn on 2-step verification and create an [app password](https://myaccount.google.com/apppasswords). Optional `SMTP_HOST` (default `smtp.gmail.com`) and `SMTP_PORT` (default `465`). Without email settings, local development prints the reset link in the server log; production needs them. |
| `RESEND_API_KEY` | Alternative to SMTP: send through [Resend](https://resend.com). It only delivers to your own account email until you verify a domain. |
| `EMAIL_FROM` | Optional sender, for example `Expense Tracker <you@gmail.com>`. Gmail only sends as your own address. |
| `APP_TIME_ZONE` | Optional. IANA time zone used for accounts that have not got their own. Defaults to `Asia/Kolkata`. |

`.env` is git-ignored. Never commit real credentials.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate the Prisma client, then build for production |
| `npm start` | Run the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests once (`npm run test:watch` re-runs them as you edit) |

The generated Prisma client (`src/generated/prisma`) is not committed. `npm install` and `npm run build` both generate it, so a fresh clone builds without extra steps.

### Running the tests

Tests live next to the code they check, as `lib/*.test.ts`, and import with the same `@/` paths as the app. They need no database or browser.

| File | What it covers |
|---|---|
| `lib/money.test.ts` | Rupees to paise, formatting, rejected amounts |
| `lib/budget.test.ts` | Percent used, the 80% and 100% thresholds, summaries, alerts, days left in a month, safe to spend per day (including over budget, the last day and leap years) |
| `lib/time.test.ts` | "Today" and "this month" around midnight in several time zones |
| `lib/auto-categorize.test.ts` | Known and unknown merchants, whole-word matching, rule priority, and checks on the rule table itself |
| `lib/csv-import.test.ts` | Header detection, Debit/Credit and single-amount layouts, date formats, skipped rows |
| `lib/import-filter.test.ts` | The "To check" and "Already added" filters on the import review |
| `lib/expense-query.test.ts` | Expense search, sorting and paging |
| `lib/currency.test.ts` | Currency formatting and the supported list |
| `lib/password-reset.test.ts`, `lib/reset-email.test.ts`, `lib/welcome-email.test.ts`, `lib/email.test.ts` | Reset links, email wording and sending |
| `lib/manifest.test.ts` | The PWA manifest and icons |

`package.json` overrides `rollup` with its WebAssembly build (`@rollup/wasm-node`). Vitest's bundler normally loads a native add-on, and on machines where Windows Application Control blocks unsigned native files that fails with "An Application Control policy has blocked this file". The WebAssembly build behaves the same and works everywhere; it is only used when running tests, not by the app or `next build`.

### Demo account

`npx prisma db seed` creates `demo@example.com` with the password `demo12345`.
This is for local development only. Do not run the seed against a production database.

### Migrations

Apply migrations with `prisma migrate deploy`. One migration adds a partial unique index
(`Budget_overall_userId_month_key`) that Prisma cannot express in `schema.prisma`, so a
future `prisma migrate dev` may try to drop it. Read any generated migration before applying it.

## Project structure

```
app/
  (app)/                 signed-in pages sharing the sidebar layout
    dashboard/           summary cards, charts, recent expenses, month selector
    expenses/            list, add (new/), edit ([id]/edit/) and CSV import (import/)
    budgets/             monthly and per-category budgets
    recurring/           recurring expenses
    settings/            account page: password, currency, custom categories
  api/auth/[...nextauth] Auth.js route handler
  login/  sign-up/       public auth pages
  forgot-password/  reset-password/  emailed one-time reset links
  manifest.ts            PWA web app manifest
components/app/          navigation, expense form, delete dialog
lib/                     db client, auth, money and date helpers, validation schemas
prisma/                  schema, migrations, seed
proxy.ts                 route protection (the Next 16 name for middleware)
```

## Design notes

- **Money is stored in whole minor units.** `₹199.50` is stored as `19950`. The currency is a display setting on the Account page (14 currencies with 2 decimal places, from Indian and Sri Lankan rupees to dollars, euros and dirhams): it changes the symbol and number format, and does **not** convert amounts. Currencies without 2 decimals (such as the yen) are left out on purpose. Input is parsed with string
  arithmetic, never floating point, and the column is a 32-bit integer (maximum ₹21,474,836.47).
- **Dates are calendar dates.** An expense date is stored at UTC midnight, so it never shifts
  into another day or month because of a time zone. Month filters use the same boundaries.
- **Your data can leave with you.** The Account page downloads expenses as CSV (which the importer reads back) or everything as JSON, and can delete the account and all its rows after the email and password are typed.
- **Sessions end with the password.** Logins are 30-day signed tokens, each carrying the user's `sessionVersion`. Changing or resetting the password raises it, which signs out every other device on its next request. The check costs one primary-key lookup per request; if the database cannot be reached the session is kept rather than deleted.
- **Time zones.** Each user has their own (detected from the browser at sign-up, changeable on the Account page), and it decides what "today" and "this month" mean, including when recurring expenses are added. Accounts created earlier use `APP_TIME_ZONE` (default `Asia/Kolkata`) until they choose one.
- **Budget maths is pure.** `lib/budget.ts` has no database, clock or other imports; callers pass
  the data and today's date in, so every rule (thresholds, alerts, safe-to-spend) is easy to test.
- **Authorisation does not rely on the proxy alone.** `proxy.ts` redirects early, but every
  protected page and every server action checks the session itself, and every query is scoped
  to the signed-in user's id. Updates and deletes match on both the record id and the user id.
- **Installable as an app (PWA).** A web app manifest (`app/manifest.ts`), icons drawn from the logo (`public/icons`), a theme colour that follows light/dark, and a small service worker (`public/sw.js`). On Android and desktop Chrome use "Install app"; on an iPhone use Share, then "Add to Home Screen". It opens full screen on the dashboard, with Add expense, Dashboard and Budgets shortcuts on the icon. Offline support is deliberately minimal: when a page cannot be loaded, an offline page is shown. Nothing else is cached, because pages show a person's own money. The worker is registered in production only.
- **Phone navigation sits at the bottom.** Below tablet width a tab bar (Dashboard, Expenses, Budgets, More) with a raised "+" for adding an expense replaces the top menu; Recurring, Account and log out are under More. On the expense list, Edit and Delete are real buttons with a confirmation dialog. Tablets and laptops keep the sidebar.
- **Built for thumbs.** Below laptop width (1024px) every button, field, link and checkbox has a tap area of at least 44px, and form fields are 16px so iPhones do not zoom in on focus. From laptop width up the denser desktop sizes return. Checked at 320 to 768px wide with no sideways scrolling.
- **The database client is created on first use**, so building without `DATABASE_URL` works.
  The first query without it fails with a clear message.

## Known limitations

- Rate limits: 5 wrong passwords for one email from one address in 15 minutes (also 30 login attempts per address and 20 per email), 5 sign-ups and 5 forgot-password requests per address per hour, 5 password-change and 5 delete-account attempts per account in 15 minutes, 3 reset emails per account per hour, and a daily ceiling on all outgoing mail. Counters live in the `RateLimit` table with emails and IP addresses hashed. The visitor's address is taken from the proxy headers that Vercel sets; behind another proxy, check that it sets them. If the counter cannot be read (for example the migration has not been applied), requests are allowed and the error is logged.
- Security headers are set in `next.config.ts` from `lib/security-headers.ts`: a Content-Security-Policy that only allows the app's own origin, HSTS, no framing, `nosniff`, and referrer and permissions policies. The policy has to allow inline scripts, because a per-request nonce cannot be used with partially prerendered pages. Adding a third-party script, font or image means listing it there.
- There is no email verification.
- Sign-up reveals whether an email is already registered.
- Search matches text inside notes and category names (not whole-word or fuzzy), plus exact amounts. Category colours are not customisable.
- `npm audit --omit=dev` reports no vulnerabilities in what runs in production. The 7 moderate findings that remain are in development tooling (`typescript-eslint` and its `minimatch`), and none have been force-fixed.
- `next-auth` v5 is still a beta release.
- Category chart colours are fixed per chart, not per category: the bars are one hue because a donut or pie with stable per-category colours cannot keep every neighbouring pair of slices distinguishable. Identity comes from the labels.
