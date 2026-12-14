# Obscura spike (task A3)

Date: 2026-12-13. Versions: Obscura 0.2.9 (reports Chrome/143, V8 14.5), `@playwright/test` 1.66.0
(`chromium.connectOverCDP`), Next 16.2.10 (`next dev --webpack`), React 19.2.7. Windows 11, demo server on :3000.

**Verdict: Obscura does not hydrate the app (dev server). Server-rendered pages work fully once a session is injected,
but anything that needs client-side React must run on Chromium. A production build was not tested.**

## Results

| # | Check | Result |
|---|-------|--------|
| 1 | `/login` loads and React hydrates | Loads (200, no console errors, no failed requests) but **does not hydrate**: no `__react*` keys on DOM nodes, no `next-route-announcer`, the Sign in button stays `disabled` after `fill`/`pressSequentially`, still unhydrated after 15 s. `window.next` exists and `[HMR] connected` is logged, with no error. Edge (`channel: 'msedge'`) hydrates the same page. |
| 2 | Login, cookie, `/dashboard` | The form can't be submitted (see 1). With `POST /api/auth/login` through `context.request`, the response is 200 but **Obscura's context receives no cookies**, because the tokens come in the JSON body and `context.request` doesn't share cookies with the Obscura context. Workaround that works: read `data.accessToken` / `data.refreshToken` from the body and call `context.addCookies` with `accessToken` and `refreshToken` (httpOnly, lax). After that `/dashboard` renders the demo data. |
| 3 | Client-side navigation | **Not working.** Clicking the `/recipes` sidebar link changed the URL and heading, but the document was reloaded (a `window` marker was lost), so it's a full navigation, as expected without hydration. |
| 4 | `storageState`, viewport | Works. `storageState()` from the injected context into a new context with a 375x812 viewport landed on `/dashboard` and kept the viewport. `setViewportSize` works. |
| 5 | Events | `console` and `response` fire. `requestfailed` never fired, but nothing failed, so it is untested. |
| 6 | `page.screenshot()` | Works (PNG, about 23 KB). |
| 7 | Routes (logged in, injected cookies) | All 14 return 200 with a heading, no console errors, no 4xx/5xx responses, no failed requests. See below. |

Routes (h1/h2): dashboard "Home", planner "Dec 13 – Dec 19", recipes "Recipes", recipes/new "New recipe",
shopping "Dec 13 – Dec 19", chores "Chores", rewards "Rewards", calendar "Calendar", lists "Lists",
family "Family", profile "Profile", settings "Settings", users "Users". `/kiosk` redirects to `/dashboard` ("Home");
kiosk mode is not enabled in the demo data, so it is not exercised.

Other behaviour: `connectOverCDP`, `newContext`, `newPage`, `goto`, locators, `evaluate`, `waitForURL` work. The Obscura log has
`Runtime.callFunctionOn: Could not find object with given id` warnings and `WS read error 10054` on client disconnect.

## Recommendation for A4/A5

- `obscura` project: server-rendered checks with a session injected through `addCookies` (log in via API in the
  fixture). That covers the A5 smoke loop: visit every route, assert a heading renders, no console errors and no
  failed or 4xx/5xx responses, plus unauthenticated redirects to `/login`, `storageState` reuse and API-level checks.
- `chromium` project: the login form (hydration), logout, every form, button and dialog, client-side navigation, and
  all viewport and layout specs (desktop, tablet, phone). A5's login and logout steps run here. Do not make the
  Obscura fixture depend on the login UI.
- Fixture: connect once per worker and create a context per test (worked here; per-test connects not stress-tested).
  Start Obscura with `--allow-private-network`. Treat an Obscura-only failure as unconfirmed until it reproduces on Chromium.
- Untested: hydration on a production build (`next build && next start`). Try it in A4 with a production `webServer`;
  if it hydrates, the `obscura` project can take over forms and client navigation.
