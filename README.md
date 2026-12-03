# splityy

**Your money, minus the drama.** Split trip and outing expenses with friends: who paid, who owes, and the fewest payments to settle up.

**Live:** https://tabby-lovat-rho.vercel.app

splityy (formerly tabby) is a Splitwise-style web app for small friend groups, made for India. Everything is in rupees, paying back is a UPI tap away, and it keeps working when you lose signal halfway up a mountain. It installs to your home screen like a native app.

## Features

**Groups**
- Create a group for a trip, flat or coffee habit, then share an invite link
- Live updates: when a friend adds an expense, everyone sees it right away
- Rename, change icon, remove members, leave or delete a group once everyone is settled

**Expenses**
- Split **equally, by exact amounts, by percentage, or by shares**
- Amounts are stored in whole paise, and rounding leftovers go to members in a fixed order, so every split adds up exactly
- Categories, notes, dates and **receipt photos**
- Only the group owner and the payer can edit or delete an expense; deletes can be undone
- Search and filters, **CSV export**, and a spending summary per group

**Balances and settling up**
- Overview with your total balance, what you're owed and what you owe, across all groups
- **Smart settle:** the fewest payments that clear the group (at most n−1)
- **Expense by expense:** pay back specific shares instead
- **Pay via UPI:** opens your UPI app with the amount filled in (or copies the UPI ID on desktop), then asks "did it go through?" when you come back
- The person receiving confirms each payment; payments can be edited
- Friends page with your net balance with each person across groups, and an activity feed

**Works offline**
- Installable PWA with app icons and iPhone launch screens
- Pages you've opened stay viewable offline, with a note saying how old the saved copy is
- Add expenses with no signal: they wait on the device and sync automatically when you're back online. A repeat sync never creates a duplicate.

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 15 (App Router, Server Components, Server Actions), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4 with design tokens from the Framer design, Plus Jakarta Sans, lucide icons |
| Backend | Supabase: Postgres, Auth, Realtime, Storage |
| Auth | Google sign-in (email magic link available for local development) |
| Hosting | Vercel (Mumbai region, `bom1`) with a daily cron job |
| Tests | Vitest (app logic) and pgTAP (database rules and functions) |

## How it works

```
Phone / browser (installable PWA + service worker)
  ├─ Server Components   read data through Supabase with the user's session
  ├─ Server Actions      call Postgres functions for every write
  ├─ Client Components   Realtime subscriptions, offline queue, UPI flow
  └─ public/sw.js        caches pages for offline viewing
Supabase
  ├─ Postgres            tables, balance views, RPC functions, row-level security
  ├─ Auth                Google OAuth
  ├─ Realtime            expense, payment and membership changes
  └─ Storage             receipts bucket, readable only by group members
Vercel Cron              daily cleanup of abandoned receipt photos
```

Rules the code follows:
- **Money is integer paise** everywhere (`bigint` in the database). Rupees only appear at the UI edge (`lib/money.ts`).
- **Balances are calculated, never stored.** They come from SQL views over expenses and payments, so they can't drift out of sync.
- **Every write that touches several rows is one Postgres function** (for example `add_expense`, `record_settlement`), so an expense can never be half-saved.
- **Row-level security on every table:** you can only see groups you belong to, and the profiles of people you share a group with.

## Project structure

```
app/
  (app)/            signed-in pages: overview, groups, expenses, settle, summary,
                    activity, friends, profile
  join/[code]/      invite links
  login/  auth/     sign-in, OAuth callback, sign-out
  api/cron/         receipt cleanup job
  offline/  privacy/  terms/
components/         expense form and list, group card, activity feed, UPI button,
                    offline sync, receipts, navigation
lib/
  money.ts  split.ts  settle.ts  summary.ts  csv.ts  offline-queue.ts   (pure logic + tests)
  data/             server-side queries
  supabase/         browser, server, middleware, realtime and admin clients
supabase/
  migrations/       schema, RLS policies, views and functions
  tests/            pgTAP tests
public/             service worker, icons, iPhone launch screens
scripts/            icon generator
```

## Running locally

**You need** Node 22+, Docker (for the local Supabase stack) and the [Supabase CLI](https://supabase.com/docs/guides/cli).

```bash
npm install
supabase start
cp .env.example .env.local
```

Fill in `.env.local`. The Supabase values come from `supabase status`:

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | API URL (`http://127.0.0.1:54321` locally) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key |
| `NEXT_PUBLIC_SITE_URL` | Base URL used in invite links |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for the receipt cleanup job. Never expose it to the browser. |
| `CRON_SECRET` | Any long random string; Vercel Cron sends it to the cleanup job |
| `NEXT_PUBLIC_ENABLE_EMAIL_LOGIN` | `true` locally to show the email sign-in form |

Then start the app:

```bash
npm run dev
```

Open http://localhost:3000. Sign-in emails land in Mailpit at http://127.0.0.1:54324, and Supabase Studio is at http://127.0.0.1:54323.

To use Google sign-in locally, put `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in `supabase/.env` (git ignores it) and restart Supabase.

### Useful commands

```bash
npm test                  # Vitest: money, splits, settle up, offline queue, CSV, …
supabase test db          # pgTAP: RLS, permissions, balances, payments
npm run lint && npm run typecheck
supabase db reset         # re-apply all migrations and the seed data
npm run db:types          # regenerate lib/database.types.ts after a migration
npm run icons             # regenerate app icons and launch screens
```

## Deploying

1. Create a Supabase project and push the schema: `supabase link`, then `supabase db push`.
2. In Supabase Auth, turn on Google sign-in and add `https://<your-domain>/auth/callback` to the redirect URLs.
3. Import the repo into Vercel and set the environment variables above. Leave `NEXT_PUBLIC_ENABLE_EMAIL_LOGIN` unset unless you've configured your own email provider (Supabase's built-in email only reaches your own team).
4. `vercel.json` runs the functions in Mumbai and schedules the daily receipt cleanup. Put your Supabase project in the Mumbai region too, so the app and database sit close together.

## Tests

- **84 Vitest tests** for the pure logic: money parsing and formatting, all four split types, settle-up algorithms, spending summary, CSV, search filters and the offline queue.
- **14 pgTAP suites (154 checks)** acting as different users against the real schema: access rules, who can edit what, balance maths, payments and confirmations, former members, offline duplicate protection, group deletion and receipt cleanup.

## Design

The visual design comes from the "tabby" Framer project (the app's old name): a dark UI with charcoal rounded cards, a yellow balance card, orange primary buttons, and signed `+`/`–` amounts. Colors are Tailwind theme tokens in `app/globals.css`.

## Roadmap

Receipt scanning (OCR), recurring expenses, push notifications, and spending insights by category.

---

[CLAUDE.md](CLAUDE.md) has the conventions for working on the code.
