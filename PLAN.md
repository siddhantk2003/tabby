# tabby — Architecture & Design Plan

> "Your money, minus the drama." A Splitwise-style web app for trips and outings with friends.

## 1. Decisions (locked)
| Topic | Decision |
|---|---|
| Currency | **INR only.** Amounts stored as integer **paise** (`bigint`). No currency columns. |
| Backend | **Supabase**: Postgres, Auth, Realtime, Storage, RLS |
| Accounts | **Everyone needs an account.** No guest/placeholder members. |
| Frontend | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, installable as a PWA |
| Hosting | Vercel + Supabase free tier |
| Testing | Vitest for money/split logic, pgTAP or SQL tests for RLS |

## 2. Design (from Framer project "tabby")
Only one screen is designed so far: the **Overview dashboard** (Desktop, with Tablet and Phone breakpoints defined).

**Visual language**
- Dark UI: near-black background, slightly lighter charcoal cards, large rounded corners (~16px)
- Accent: warm **yellow** (hero balance card) and **orange** (primary CTA "Add expense", "New group" chip, avatar)
- Positive amounts in yellow/orange with `+`, negative with `–`
- Small line icons in rounded-square tiles; emoji/illustration avatars for groups
- Friendly copy: "Big plans. Small tabs. Let's keep it that way.", "Split the bill. Not the friendship."

**Overview layout**
- **Sidebar:** logo; nav: Overview, Your groups, Activity, Friends; tagline card; user chip (name, "Personal account")
- **Header:** greeting "Hey, {name}", search, notifications, avatar, **+ Add expense**
- **Balance row:** big "Your total balance" card (net ₹), plus "You're owed" and "You owe" cards
- **Your groups:** 2-col cards: icon, name, "N friends · M expenses", your net in this group, member initials, ⋯ menu
- **Recent expenses:** filter chip ("This month"); rows: icon, title, group · who paid, total, your share delta
- **The latest:** right rail activity feed (expense added, settlement "You paid Aarav", etc.)

**Screens still to design** (I'll build these in the same style unless you design them in Framer first):
Sign in · Group detail (expenses / balances / members) · Add/Edit expense (sheet/modal) · Settle up · Invite/Join · Activity · Friends · Profile.
Mobile: sidebar becomes a bottom tab bar, and "Add expense" becomes a floating button.

## 3. Architecture
```
Browser (Next.js PWA)
  ├─ Server Components  → read via Supabase server client (cookie session)
  ├─ Client Components  → Realtime subscriptions + optimistic UI
  └─ Server Actions     → call Postgres RPCs (add_expense, settle_up, …)
Supabase
  ├─ Auth (Google + email magic link)
  ├─ Postgres (tables, views, RPC functions, RLS)
  ├─ Realtime (postgres_changes on expenses/splits/settlements)
  └─ Storage (receipts bucket, RLS by group membership)
```

## 4. Data model
```sql
profiles        (id uuid pk → auth.users, name, avatar_url, upi_id, created_at)
groups          (id, name, icon, invite_code unique, created_by, created_at, archived_at, deleted_at)
group_members   (group_id, user_id, role ['owner'|'member'], joined_at)  pk(group_id,user_id)
expenses        (id, group_id, paid_by, amount_paise bigint >0, title, category,
                 split_type ['equal'|'exact'|'percent'|'shares'], spent_at date,
                 note, receipt_path, created_by, created_at, updated_at, deleted_at)
expense_splits  (expense_id, user_id, share_paise bigint >=0)  pk(expense_id,user_id)
settlements     (id, group_id, from_user, to_user, amount_paise, note, created_by, created_at, deleted_at,
                 expense_id,  -- set when it pays back one person's share of one expense
                 confirmed_at, confirmed_by)  -- receiver's confirmation
settlement_allocations (settlement_id, expense_id, user_id, amount_paise)  -- shares a lump payment covered
activity        (id, group_id, actor_id, kind, payload jsonb, created_at)   -- feeds "The latest"
```
**Invariants**
- `sum(expense_splits.share_paise) = expenses.amount_paise`, enforced inside the RPC
- `paid_by` and every split user must be members of the group
- Soft-delete only (`deleted_at`), so "undo" is possible

**Views**
- `group_balances(group_id, user_id, net_paise)` = paid − owed + settlements sent − settlements received
- `my_balance_summary()`: total owed to me, total I owe, net. Powers the three balance cards.
- `pairwise_debts` for the Friends page (net between me and each friend across groups)

**RPCs (security definer, membership-checked)**
`create_group`, `preview_invite(code)`, `join_group(invite_code)`, `update_group` (any member), `delete_group` (owner, everyone settled; soft via `groups.deleted_at`), `add_expense(...)`, `update_expense`, `set_expense_deleted` (delete + undo), `leave_group` (only when settled; owner hands over; last one out archives), `record_settlement`, `regenerate_invite`

**RLS:** a row is visible/writable only if `auth.uid()` is in `group_members` for its `group_id`. Editing or deleting an expense is further limited to the group owner and the person who paid. Profiles are readable by people who share a group.

## 5. Core logic (`lib/`)
- `money.ts`: parse "₹1,250.50" → 125050 paise; format with `Intl.NumberFormat('en-IN')` (lakh grouping)
- `split.ts`: equal / exact / percent / shares → paise per member. Rounding remainder paise go to members in a deterministic order, so totals always match.
- `settle.ts`: greedy min-cash-flow (largest debtor → largest creditor), at most n−1 transfers ("Smart settle"), plus per-expense unpaid shares grouped by person ("Expense by expense"). The Settle up page offers both and shows how many payments each needs.
- UPI: `upi://pay?pa={upi_id}&pn={name}&am={rupees}&cu=INR&tn=tabby`, then "Mark as paid" records a settlement

## 6. Routes
```
/login                      /join/[code]
/                           Overview (the Framer screen)
/groups                     /groups/new
/groups/[id]                tabs: Expenses · Balances · Members
/groups/[id]/settle         /activity    /friends    /profile
Add/Edit expense: modal (intercepting route) on desktop, full sheet on mobile
```

## 7. Project structure
```
app/            routes above, (auth) and (app) route groups
components/     ui/ (shadcn), balance-card, group-card, expense-row, activity-item, …
lib/            supabase/{client,server,middleware}.ts, money.ts, split.ts, settle.ts
supabase/       migrations/*.sql, seed.sql, tests/
public/         manifest.webmanifest, icons
```

## 8. Milestones
1. ✅ **Setup:** Next.js, Tailwind theme tokens from the Framer design, Supabase project, auth, profiles
2. ✅ **Groups:** create, invite link, join, members
3. ✅ **Expenses:** add/edit/delete with the 4 split types, plus the RPC and its tests
4. ✅ **Balances & Overview:** views, the dashboard matching Framer, realtime
5. ✅ **Settle up:** min transfers, UPI link, record settlement, activity feed
6. ✅ **Polish:** Friends page, PWA install (manifest + generated icons), mobile layout fixes, receipts upload, empty states

**Done after milestone 6:** offline mode (view saved pages, add expenses offline with automatic, duplicate-safe sync).

**Also done:** search & filters, CSV export, spending summary, abandoned-receipt cleanup, saved-copy age banner, member removal, payment edits.

**Later:** receipt OCR, recurring expenses, push notifications, CSV export, categories analytics.
