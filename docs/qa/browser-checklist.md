# Browser checklist

The script the `visual-check` agent follows for a browser pass, and the route list the Playwright smoke
spec (`apps/server/e2e/smoke.spec.ts`) walks. When a route is added or removed, update both.

## Setup

1. Start the demo server on a fresh database: `pnpm --filter server demo` (runs `demo:reset`, then
   `demo:dev`), or `preview_start server-demo` from `.claude/launch.json`. Never point a pass at a real
   database.
2. Sign in with the demo seed login from `apps/server/src/lib/db/seed-demo.ts` (the admin user). Don't
   copy the credentials into reports.
3. Check every route at three viewports:
   - **Desktop** 1280×800
   - **Tablet (kiosk)** 768×1024, and turned to 1024×768
   - **Phone** 375×812

## On every route, at every viewport

- No console errors, and no failed network requests (4xx/5xx or aborted), apart from the expected ones
  listed below.
- No horizontal scroll at phone size (`document.documentElement.scrollWidth <= innerWidth`).
- Nothing overlaps or is clipped; text stays readable; long names wrap or truncate cleanly.
- Tabbing through the page shows a visible focus ring on every control.
- The navigation fits: the sidebar on desktop and a landscape tablet, the bottom bar on a portrait tablet and phone.
- On a touch screen, every control is at least 44px and nothing needs a drag, hover or right-click.
  `e2e/touch.spec.ts` measures this on both tablet sizes; a real tablet is still needed for the on-screen
  keyboard, Safari's zoom and leaving the screen on overnight.

## Routes

| Route | Signed in | Must show | Look for |
|---|---|---|---|
| `/login` | No | The sign-in form; "Sign in with Google" only if Google OAuth is configured | The form fits at phone size with no horizontal scroll |
| `/forgot-password` | No | The email form | |
| `/setup` | No (empty database) | The wizard's first step | Only reachable on an empty database; with the demo data it redirects away |
| `/dashboard` | Yes | The widget grid with demo data | Widgets reflow at tablet and phone size; nothing overlaps |
| `/planner` | Yes | This week's meal grid | Seven columns on desktop, four on a tablet, a stacked list on phone; the button beside a meal moves or removes it |
| `/recipes` | Yes | The recipe list with images | Images load from `/api/uploads` or the seed sources; avoidance flags show |
| `/recipes/[id]` | Yes | Ingredients, steps, ratings | Open the first recipe from the list |
| `/recipes/new` | Yes | The recipe form | Fields stack at phone size |
| `/recipes/generate` | Yes | The AI generator | With no AI key set it explains what's missing rather than failing |
| `/shopping` | Yes | The shopping list grouped by section | Check-off tap targets are comfortable at phone size |
| `/chores` | Yes | Chores assigned per member | Member colours carry through |
| `/chores/manage` | Yes | Chore management | |
| `/rewards` | Yes | Reward balances per member | Member colours carry through |
| `/rewards/manage` | Yes | Reward management | |
| `/calendar` | Yes | Each view: month, week, day, agenda | Events don't overflow their cells |
| `/lists` | Yes | Lists and their tasks | |
| `/family` | Yes | Members with icons and colours | |
| `/profile` | Yes | Avatar (Gravatar or initials), name, email | |
| `/settings` | Yes, admin | Every card: Users, Navigation layout, Household & meal planning, Units & formats, AI Providers, Recipe photos, Integrations — Google OAuth, Email (SMTP), Observability, Kids mode PIN, Danger zone | Secrets are never shown in plain text; nothing in Danger zone is clicked |
| `/users` | Yes, admin | The user list with roles | Hidden from a `household_member` |

### Kiosk mode

Kiosk mode isn't a page. Visiting `/kiosk` sets a long-lived `kiosk_mode` cookie and redirects to
`/dashboard`; `/kiosk/exit` clears it. Check it at tablet size, then exit so later checks aren't affected.

| Step | Must show | Look for |
|---|---|---|
| Visit `/kiosk` | `/dashboard` with the trimmed nav: Dashboard, Calendar, Chores, Rewards, Recipes | Tap targets at least 56px; no Log out button; readable from across a room |
| Visit `/settings` and `/users` | Blocked (redirected away) | |
| Visit `/kiosk/exit` | The full nav again | |

## Expected noise

Record anything here that's known and accepted, so a pass doesn't re-report it. Each entry names the
route, the message and the issue tracking it.

- None yet.

## Report format

For each route: viewport, pass or fail, and for each failure what's wrong, where on the page, and a
severity (blocking, functional, cosmetic). End with the list of new findings to file as issues labelled
`1.0`.
