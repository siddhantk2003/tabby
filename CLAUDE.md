# CLAUDE.md

splityy (formerly tabby) is a Splitwise-style web app for splitting trip and outing expenses among friends.
Full architecture, data model, routes and milestones are in **PLAN.md** (local only, not committed). Read it before starting a feature and keep it updated when decisions change.

## Stack
- Next.js (App Router) + TypeScript (strict) + Tailwind + shadcn/ui, installable as a PWA
- Supabase: Postgres, Auth (Google + magic link), Realtime, Storage, RLS
- Vitest for unit tests. Hosted on Vercel.
- Production: Supabase in Mumbai (ap-south-1), so Vercel functions run in `bom1` (`vercel.json` `regions`). Keep them in the same region; a US region makes every page several times slower.

## Hard rules
- **Money is integer paise** (`bigint` in DB, `number` in TS, always whole). Never store or compute rupees as floats. Convert only at the UI edge via `lib/money.ts`. Format with `Intl.NumberFormat('en-IN')`.
- **INR only.** Do not add currency fields or FX logic.
- **Every user has an account.** No guest or placeholder members.
- Splits must always sum exactly to the expense amount. Rounding remainder paise go to members in a deterministic order (`lib/split.ts`).
- Split shares are computed by `computeSplit` (`lib/split.ts`) **on the server** from the raw inputs; never trust shares sent by the browser. The RPC re-checks the sum anyway.
- Percentages are stored as **basis points** (33.33% = 3333) so they stay integers. `expense_splits.weight` keeps what the user typed (bp / share count / paise) for the edit form.
- Balances are **derived** (SQL views), never stored.
- Multi-row writes (expense + splits, settlements) go through **Postgres RPC functions**, never several client inserts.
- Every table has **RLS** keyed on `group_members`. Never use the service-role key in client code.
- Deletes are soft (`deleted_at`).
- **Only the group owner or the expense's payer can edit, delete/restore, or change the receipt of an expense** (`can_edit_expense()` in SQL, enforced in the RPCs). Any member can add expenses and view them; others get a read-only view. The creator may attach the first receipt when adding on someone else's behalf.
- **Only the person who sends money records it** (`record_settlement`, `set_share_paid(paid=true)` reject anyone else). The receiver **confirms** (`confirm_settlement`) or rejects it (undo). Never add "mark as received" or owner-records-for-others flows: they let people record money that went elsewhere, or record one payment twice.
- **Correcting payments**: the sender can change a lump payment's amount (`update_settlement`; it needs confirming again and its expense ticks are redone). Unconfirmed payments can be undone by either side; once confirmed, only the receiver can delete one. Per-expense payments are fixed by undo + re-mark.
- **Editing / deleting groups**: any member can rename or change the icon (`update_group`). Only the owner can delete, and only when everyone is settled (`delete_group`). Deleting sets `groups.deleted_at`; `is_group_member()` and `shares_group_with()` ignore deleted groups, so RLS and RPCs hide them everywhere without per-query filters.
- **Removing members**: owner only, and only when the member is settled (`remove_member`, same rule as `leave_group`). Logged as `member_removed`.
- **Expenses with former members**: the edit page passes people who left as `former` members; `ExpenseForm` then locks amount, payer and split. `update_expense` skips rewriting splits when the money is unchanged, and still refuses money changes involving non-members.
- **Names on history**: profiles are visible to anyone who shares a group *or appears in a group's history* (`in_my_groups_history`). Look up names with `getNames()` (`lib/data/profiles.ts`) for people who may have left, not just `group_members`.
- **Signed out mid-use**: server actions are not redirected to /login by the middleware; `writeExpense` returns `authExpired`, the form keeps the expense in the offline queue and sends the user to `/login?reason=signed-out`, and the queue pauses (not "failed") until they sign in.
- **Per-expense "paid back"** = a per-share settlement (`settlements.expense_id`) **or** a matching row in `settlement_allocations` (a lump payment that covered that share). `share_is_paid()` in SQL and `paidInfo()` in `lib/data/expenses.ts` must agree. A lump payment straight to someone auto-allocates to the payer's unpaid shares of the receiver's expenses, oldest first. Edits make allocations stale automatically; undoing the payment removes its ticks. Never store a separate paid flag.
- Settle up has two modes: **Smart settle** (`suggestTransfers`, fewest payments) and **Expense by expense** (`unpaidShares`/`debtsByPair`). Expense mode only offers pay buttons for shares that fit within what the user actually owes overall (`capToOwed`, oldest first); the rest show as covered.
- UPI: always use `UpiPayButton` (`components/upi-pay-button.tsx`), never a raw `upi://` link. It copies the UPI ID, opens the app, then asks "did it go through?" on return (visibilitychange, or after a reload via sessionStorage) and calls the caller's mark-paid action. If no app opens (laptop), it says so and still offers Mark as paid. UPI apps never report back, so the user always confirms.
- The `activity` feed is written **only by database triggers** (on expenses, settlements, group_members). Never insert into it from app code; to log something new, add a trigger.
- Use `clock_timestamp()` (not `now()`) for timestamps that must order events within one transaction.

## Conventions
- Schema changes only via `supabase/migrations/*.sql` (Supabase CLI). Regenerate types into `lib/database.types.ts` after each migration.
- Server Components read data; Server Actions call RPCs; Client Components handle Realtime and optimistic UI.
- **Name**: user-facing text says "splityy" (lowercase). Internal identifiers keep "tabby" on purpose: localStorage/sessionStorage keys (`tabby:offline-expenses` etc.), service-worker cache names, CSS class names, the `tabby.removed_by` Postgres setting and `supabase/config.toml` `project_id`. Renaming storage keys would strand expenses queued offline on people's phones, and renaming `project_id` would give local Supabase fresh, empty Docker volumes.
- Supabase clients live in `lib/supabase/{client,server,middleware}.ts`. Data-reading helpers live in `lib/data/`.
- Server code reads the signed-in user with `auth.getClaims()` (checks the token locally with the project's ES256 keys), not `auth.getUser()` (a network call to Supabase Auth on every request). Live pages use `useLiveRefresh` (`lib/use-live-refresh.ts`): debounced refresh on change events, plus a catch-up refresh on returning to the app, coming back online, or the channel rejoining (phones drop the socket in the background and missed events are never replayed).
- Realtime: always subscribe via `subscribeAuthed` (`lib/supabase/realtime.ts`). A plain `.channel().subscribe()` can connect as `anon`, and RLS then silently drops every event.
- RLS changes need a pgTAP test in `supabase/tests/` (act as users via `request.jwt.claims`).
- Pure logic (`money`, `split`, `settle`, `expense-math`, `expense-filter`, `summary`, `csv`, `offline-queue`) lives in `lib/` with Vitest tests alongside. Browser code must import pure helpers from these, not from `lib/data/*` (server-only).
- Mobile-first: sidebar on desktop, bottom tab bar + floating "Add expense" on mobile.
- Multi-column CSS grids use `grid-cols-1` and `minmax(0,…)` tracks; plain `2fr_1fr` lets long content push the page wider than a phone screen.
- Receipts: private `receipts` bucket, path `<group_id>/<random>.<ext>`. Storage RLS checks group membership from the first folder. The browser uploads directly, then `set_expense_receipt` attaches it.
- Don't run `next build` in the project folder while `npm run dev` is running (both use `.next`).
- **Offline mode**:
  - `public/sw.js` (hand-written service worker, production builds only; in dev the app unregisters it). Pages are network-first with a saved copy; each saved page's `/_next/static` files are saved too, or the page crashes offline. Never-saved pages redirect to `/offline`. Bump `VERSION` in `sw.js` when changing caching rules.
  - `WarmOfflinePages` (on the Overview) saves every group's page, Add expense and Settle up in the background, and again whenever a new service worker takes over.
  - New expenses carry a `clientId`; `add_expense(..., p_client_id)` returns the existing expense on a repeat, so retries and offline sync can't duplicate. Offline, `ExpenseForm` queues to localStorage (`lib/offline-queue.ts`, per user) and `OfflineSync` (in the app layout) sends the queue on load / back online / app foregrounded via `syncExpense`.
  - Buttons that call the server get `data-needs-online`; CSS disables them while `<html data-offline>`. Mark new server-calling buttons the same way.
  - Test offline behaviour with `npm run build` + the `prod` launch config, then stop the server to simulate no signal.

## Design
Follow the Framer project "tabby" (the app's old name; Overview dashboard): dark UI, charcoal rounded cards, yellow hero balance card, orange primary actions, `+`/`–` signed amounts, friendly copy. Define colors as Tailwind theme tokens; don't hardcode hex values in components. New screens should match this style.

**Logo**: the "split rupee coin" (design export: gold ₹ coin torn in two on a `#2A1E17` tile) + "splityy" wordmark in Fredoka SemiBold, always lowercase. Source of truth is `lib/logo-svg.ts` (the ₹ is a path from Inter Bold, since Fredoka has no ₹). Use `<Logo>` / `<LogoMark>` (`components/logo.tsx`). App icons and iPhone launch screens (`public/splash/*`, listed in `app/layout.tsx` metadata) are generated files: change `lib/logo-svg.ts`, then run `npm run icons` and commit `public/icons/*` and `public/splash/*`. Page transitions show `app/(app)/loading.tsx` (pulsing coin, after 150ms).

**Fonts**: Plus Jakarta Sans (UI) and Fredoka (wordmark only) via `next/font`. Their CSS variables must be on `<html>` (the theme tokens live on `:root`); on `<body>` they silently fall back to the system font.

## Commands
Local dev needs Docker running.
```bash
supabase start          # local Postgres/Auth/Studio (analytics disabled in config.toml)
npm run dev             # http://localhost:3000
npm test                # Vitest
supabase test db        # pgTAP RLS/RPC tests
npm run lint && npm run typecheck
supabase db reset       # re-apply all migrations + supabase/seed.sql (demo users + Goa trip)
npm run db:types        # regenerate lib/database.types.ts after a migration
```
- Local emails (magic links) land in Mailpit: http://127.0.0.1:54324
- Seeded demo logins: riya / arjun / neha / kabir `.test@example.com` (Riya has a UPI ID).
- Studio: http://127.0.0.1:54323
- `.env.local` holds `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` from `supabase status`, plus server-only `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET`. See `.env.example`.
- Receipt cleanup: `GET /api/cron/cleanup-receipts` with `Authorization: Bearer $CRON_SECRET` (daily via `vercel.json`). Uses the service-role client in `lib/supabase/admin.ts` (server-only; never import it from client code or user-facing actions).
- Google sign-in locally needs `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `_SECRET` in `supabase/.env`.
