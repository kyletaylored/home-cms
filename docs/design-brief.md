# Home CMS — design brief for a mockup pass

This is a handoff document for visual/interaction design work, not an engineering spec. Every
screen listed below is built and functional today (plain shadcn/ui primitives, no custom visual
design pass) — the goal here is to describe what exists, what it's missing visually, and concrete
reference points, so a design agent or designer can produce mockups without having to reverse-
engineer intent from the running app.

Home CMS is a self-hosted family organization system — a shared household hub for planning,
calendars, chores, and coordination, most often viewed on a wall-mounted touchscreen or tablet in a
kitchen/common area, plus a companion mobile app. Design should assume touch-first interaction and
at-a-glance readability from a few feet away, not a mouse-and-keyboard desktop app.

## Reference points

For visual research only — not a positioning statement, and not to be treated as "the same feature
set," just useful comparables for how family-hub touchscreen products solve similar problems:
Skylight Calendar, Cozyla, and Hearth. Where a specific pattern below is drawn from one of these,
it's called out explicitly.

## Cross-cutting principles

These apply across every screen listed below, not just one:

- **Chore/reward cards, not rows.** Large, tappable cards with an icon — not a checkbox-and-label
  list row. The tap target IS the card. Matters most in Kids Mode and on a wall-mounted touchscreen,
  where precision is lower than a mouse. (Reference: all three named products use card-based chore
  UI, not list rows.)
- **Per-member color coding, everywhere.** `familyMembers.avatarColor` already exists in the data
  model but is currently only used on profile avatars. Every screen below should carry that color
  through onto chore cards, calendar entries, and reward activity — a kid should be able to spot
  "my stuff" by color alone, without reading text.
- **Completion should feel like a small event, not a form submission.** Confetti/scale animation
  or similar on a chore-complete tap or reward redemption, respecting `prefers-reduced-motion`.
  Currently these are instant, silent state changes — a toast at most.
- **Minimum 56dp/56px tap targets** on every interactive element in Kids Mode and on any surface
  meant for the wall-mounted touchscreen use case — this is already the mandate in
  `apps/mobile/AGENTS.md` for Kids Mode; the mockup pass should apply the same floor to the
  equivalent web pages.
- **Weekday pickers as toggle-chip rows** (Mon/Tue/.../Sun as 7 toggleable chips), not a multi-select
  dropdown — needed wherever recurrence is configured (chore assignments today; recurring calendar
  events eventually).

## Screens needing a mockup pass

### 1. Chore board — `apps/server/src/app/(app)/chores/page.tsx`

Today's chores, grouped by assignee plus an "Anyone" open-pool section (chores aren't always
assigned to a specific person — see the family-of-four example in the plan this was built from).
Currently: a plain grouped list of shadcn `Card`s with a checkbox-like complete button. Needs:
card-based tap targets per the cross-cutting principle above, per-member color coding on each
group/card, and a completion "moment" animation. Mobile equivalent:
`apps/mobile/app/(tabs)/chores/index.tsx` and the Kids Mode variant
`apps/mobile/app/kids/chores.tsx` need the same treatment, scaled for phone/tablet.

### 2. Chores manage page — `apps/server/src/app/(app)/chores/manage/`

CRUD for chore definitions and per-member assignments (who, which days). Needs the weekday
toggle-chip control described above for `recurrenceDays` — currently a placeholder-grade control,
not yet a real designed component.

### 3. Reward catalog + redeem — `apps/server/src/app/(app)/rewards/`

Browse rewards, see your own points/currency balance, redeem (opens a PIN dialog since payout
always requires a parent). Needs: reward cards with **visual progress** toward a goal (e.g. "12 of
20 points" as a progress bar, not a bare number — matters especially for a kid who can't yet do the
mental subtraction), and a redemption "moment" once the PIN step succeeds. Mobile equivalent:
`apps/mobile/app/(tabs)/rewards/index.tsx`, PIN entry via `apps/mobile/components/pin-pad.tsx` /
`redeem-pin-sheet.tsx`.

### 4. Rewards manage page — `apps/server/src/app/(app)/rewards/manage/`

CRUD for the reward catalog (points value vs. currency value per reward). Lower priority for a
mockup pass than the kid-facing redeem flow — this is an adult/admin screen.

### 5. Unified calendar — `apps/server/src/app/(app)/calendar/`

7-day week grid mixing standalone events, meal-plan entries, tasks, and chores (chores render as a
read-only overlay — they never sync to Google Calendar by design, see the plan this was built
from). Also hosts the "digitize a flyer/email" AI assistant (paste text or a photo, extract an
event, confirm before saving). Currently a bare grid of small text-only cards per day. Needs: the
per-member color coding principle applied per-item, clearer visual distinction between the four
item kinds (event/meal/task/chore) beyond the current text badge, and larger touch targets for
tapping into a day/item on a touchscreen. Worth a real design conversation (flagged in the
originating plan, not yet resolved) about whether this becomes the app's actual landing page/"today
dashboard" instead of `/planner` — matches how all three reference products treat calendar as the
home screen, not a destination behind a nav item.

### 6. General-purpose lists — `apps/server/src/app/(app)/lists/`

Plain create-a-list, add-items, check-off UI today (packing lists, wishlists, etc. — deliberately
separate from the computed weekly shopping list). Lowest-effort screen visually — a straightforward
checklist — but should still pick up per-member color coding for "who added this" / "who checked
this off."

### 7. Family member balance/payout — existing `apps/server/src/app/(app)/family/` page, extended

Shows a family member's points/currency balance, transaction history, and (parent-only) a manual
payout button gated by the same PIN flow as redemption. Currently a plain table. Needs: the same
visual-progress treatment as the reward catalog, and the transaction history probably wants
grouping/iconography (earned vs. redeemed vs. manual payout) rather than a flat table.

## What's explicitly out of scope for this pass

- Multi-provider calendar support (Outlook/iCloud) — Google-only for v1, not a visual concern yet.
- A separate ambient/kiosk app — this is a touch-optimization pass on the existing responsive web
  app's own pages, not a new surface.
- Anything on `/planner`, `/recipes`, `/shopping` — those predate this plan and already have a
  design treatment; not part of this brief unless the calendar-as-landing-page question above
  changes `/planner`'s role.
