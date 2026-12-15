# Home CMS design system

This file is the rulebook for how Home CMS looks and behaves, on the web app and the mobile app. The
live version, with every token and component rendered, is the **design system page** on the docs site (`/design/`, source in
`apps/site/src/pages/design.astro` and `apps/site/src/components/styleguide/`). It renders the web
app's real components, so it is not part of the app image. Preview it with `pnpm --filter site dev`.
Read both before adding or changing a screen.

- **Tokens:** [`packages/shared/src/design.ts`](packages/shared/src/design.ts). This is the single
  source for colours, member colours, radius, spacing, motion and type.
- **Web theme:** [`apps/server/src/app/globals.css`](apps/server/src/app/globals.css). It holds the
  same values as CSS variables, and `src/lib/design-tokens.test.ts` fails if the two drift or a
  text colour drops below 4.5:1 contrast.
- **Mobile theme:** [`apps/mobile/tailwind.config.js`](apps/mobile/tailwind.config.js). It reads the
  same colour tokens. Radius stays on Tailwind's defaults until the mobile screens move to the system.
- **Guards:** `apps/server/eslint.config.mjs` rejects the patterns listed under
  [What we don't do](#what-we-dont-do).

## Direction

| | |
| --- | --- |
| **Product** | A shared household screen and phone app where one family plans meals, keeps its calendar and runs chores and rewards, on a server it owns |
| **Character** | Warm, orderly, legible to a kid at arm's length |
| **World** | The kitchen: the fridge door, a paper week planner, recipe cards, a wall calendar |
| **Moments** | The week (planner and calendar) and recipe cards with real food photos. These are where colour and richness belong; everything around them stays quiet |
| **Signature** | A family member's colour dot (`<MemberDot>`) next to anything they own or are assigned |

The chrome is quiet: warm neutrals, hairline borders and one accent. The family's own content carries
the colour.

## Colour

- **One accent: the leaf green (`primary`).** Use it for the primary action, the current selection
  and "today". It should cover a few percent of a screen, not more.
- **Member colour is the only other colour that means anything.** It means "who". Show it as an 8px
  `<MemberDot>`, or as an avatar background with white initials.
  - Things nobody owns (meals, unassigned items) get `NEUTRAL_ITEM_COLOR`.
  - Never colour by category. "Meal" versus "Event" versus "Task" is muted text, not a tinted card.
- **Three text roles:**
  - `foreground` for primary text
  - `muted-foreground` for secondary text, meta and captions
  - `primary-text` for accent text
- **Surfaces** are `background` (page), `card` (raised), `secondary` (inputs, active rows, quiet
  fills).
- **Borders** are hairlines (`border`, about 10% of the text colour). Depth comes from surface steps
  and hairlines; shadows go no further than `shadow-sm`, plus `shadow-lg` for floating dialogs.
- **`destructive`** is for errors, deletes and "avoid" warnings only. Use it as text with a hairline,
  never as a pink fill.
- **Contrast:**
  - Text reaches 4.5:1 on its surface in both themes. The token test checks this.
  - Every `MEMBER_COLORS` entry carries white initials at 4.5:1. Any new swatch must too.
- **Dark mode** uses the same warm ramp, not blue-grey. Every specimen on the design system page flips
  with its Light/Dark toggle.

## Type

- **Family:** DM Sans, the existing brand face.
- **Scale (`TYPE_SCALE`):**

  | Use | Size / line height | Tailwind |
  | --- | --- | --- |
  | Meta, counts | 12/16 | `text-xs` |
  | Secondary text | 14/20 | `text-sm` |
  | Body | 15/22 | `text-[15px]`, or `text-sm` in dense UI |
  | Card title | 16/22 | `text-base font-medium` |
  | Page title | 24/30 | `text-2xl font-semibold tracking-tight` (use `<PageHeader>`) |
  | Key figure | 30/32 | `text-3xl font-medium tabular-nums` |

- **Weights:** 400 and 500. Use 600 only for page titles. Build hierarchy from size and colour, not
  weight.
- **Case:** sentence case everywhere: "Chores due today", not "Chores Due Today". Never use
  uppercase labels with wide tracking.
- **Numbers:** always `tabular-nums`, in one format per screen.
- **Dates are human:**
  - Ranges read "Dec 14 – 20, 2026", day headers "Mon 14", short dates "Wed, Dec 16".
  - Never show ISO dates in visible text. They're fine in `dateTime` attributes.

## Spacing, radius and size

- **Spacing** follows a 4px grid (`SPACING`). Use Tailwind steps, not arbitrary values like `p-[13px]`.
  - Space inside a group is smaller than space between groups.
  - Equal things get equal padding.
- **Radius by size (`RADIUS`):**
  - tags and badges 6px (`rounded-sm`)
  - controls and buttons 10px (`rounded-md`)
  - cards and panels 14px (`rounded-lg`)

  For nested elements, inner radius = outer radius − padding, and never less than 4px. Avatars and
  dots are round; little else is.
- **Touch targets (`TOUCH_TARGET`):** at least 44px, and 56px in kiosk mode.
- **Page layout:**
  - The sidebar rail is 96px. Page padding is `p-4 md:p-8`.
  - Content is capped around `max-w-6xl` for wide pages and `max-w-3xl` for single-column ones.
  - Never shrink an app page into a narrow centred column.
  - On phones, nothing scrolls horizontally. The smoke tests check every route at 375px.

## Icons

- **Set:** lucide only. Use `h-4 w-4` inline and `h-5 w-5` for navigation and touch.
- **Stroke and colour:** stroke 1.5 to 1.75, coloured by text role (usually `text-muted-foreground`),
  never with their own colours.
- **No emoji as UI decoration:** not in labels, headings, toasts or empty states.
- **User-chosen emoji are data:** the icons a family picks for chores, rewards, lists and members.
  Render them plainly at text size inside a neutral `bg-secondary` box, never on a coloured tile.

## Copy

- **Headings:** the title names the context ("Calendar", "December 2026"). No greetings.
- **Punctuation:**
  - No exclamation marks.
  - No trailing periods on labels, buttons, captions or empty-state titles.
- **Placeholders** are short: "Search recipes", not "Search recipes...".
- **Empty states** say what's empty and the next step: "No chores due today", with one action at
  most. Use `<EmptyState>`.
- **Plain words:** no hype words, and no "AI-powered" on everything. Say what the thing does.

## Motion

- **One curve:** `var(--ease)`, `cubic-bezier(0.22, 1, 0.36, 1)` (`MOTION.ease`).
- **Durations:**

  | Use | Duration |
  | --- | --- |
  | Feedback (hover, press, toggles) | about 160ms |
  | Menus | about 200ms |
  | Entrances | about 360ms |

- **What to animate:** colour, background, border, opacity and transform. Name them, as in
  `transition-colors` or `transition-[transform,opacity]`. Never use `transition-all`, and never
  animate width, height or position. The one exception is a progress bar's `transition-[width]`.
- **No looping motion** on things that aren't live, no bounce and no hover-scale.
  - A press may scale to 0.97.
  - Completing a chore gives a short, calm confirmation (`animate-chore-pop`).
- **`prefers-reduced-motion`** turns it all off.

## Components

Primitives live in `apps/server/src/components/ui/`. They're hand-built shadcn components that carry
these tokens. **Never overwrite them with `shadcn add --overwrite`** (see CLAUDE.md rule 8). Shared
patterns:

| Component | Path | Use it for |
| --- | --- | --- |
| `PageHeader` | `components/page-header.tsx` | The top of every page: title, optional description, at most one primary and one secondary action |
| `MemberDot` | `components/member-dot.tsx` | "Who" on any item. Pass `null` for unowned items to get the neutral dot |
| `EmptyState` | `components/empty-state.tsx` | Any section with nothing in it yet |
| `UserAvatar` | `components/user-avatar.tsx` | Login users' photos, Gravatar or initials |
| `Card` | `components/ui/card.tsx` | Raised groups of content. Hairline border, no rim, no hover lift |
| `Badge` | `components/ui/badge.tsx` | Quiet tags. Use `outline` or `secondary`; `destructive` is text with a hairline |
| `itemColor`, `itemMeta` | `lib/calendar/item-meta.ts` | How a calendar item is coloured and described, everywhere it appears |

The full index, with live examples, is section 14 of the design system page.

### Navigation

- **Desktop and landscape:** a left rail grouped by what a family does: Home / Calendar, Planner /
  Recipes, Shopping, Lists / Chores, Rewards, Family. Settings sits at the bottom of the rail.
- **Phone:** four daily tabs (Home, Calendar, Planner, Chores) plus "More". Kiosk mode shows its
  trimmed set as tabs.

## What we don't do

The design cleanup in #69 removed these patterns, and lint rejects them in `apps/server/src`. Use the
replacement instead.

| Don't | Do |
| --- | --- |
| `uppercase tracking-wide` labels (MON, DINNER) | Sentence case, `text-xs text-muted-foreground` |
| Coloured edge bars (`border-l-4`, `border-t-4`) | A hairline card, and `<MemberDot>` for a person |
| Tailwind palette colours (`bg-indigo-500`, `text-amber-800`) | Theme tokens: `primary`, `muted-foreground`, `secondary`, `destructive` |
| `font-bold`, `font-extrabold`, `font-black` | `font-medium`; `font-semibold` for page titles |
| `transition-all` | `transition-colors`, `transition-[transform,opacity]` |
| Gradients on surfaces, `animate-ping`/`bounce`, `hover:scale-*` | Solid surfaces and a colour step on hover |
| `#6366f1` or any hardcoded member fallback | `DEFAULT_MEMBER_COLOR` |

These also aren't linted, so watch for them in review:

- emoji decoration
- pills for counts (use plain `tabular-nums` text)
- ISO dates
- greetings and exclamation marks
- placeholder boxes with a stock icon (a missing photo keeps its slot with a quiet "No photo yet")
- a new colour that means a category

## Changing the system

1. **Tokens:** change the value in `packages/shared/src/design.ts`, mirror colours and `--radius` in
   `globals.css`, and run the server tests (the token test checks both; `tailwind.config.ts` reads the
   other radii straight from `RADIUS`). Rebuild shared for mobile.
2. **New pattern:** a pattern that appears on two or more screens becomes a component in
   `components/`, gets a row in the table above, and gets a specimen in
   `apps/site/src/components/styleguide/`.
3. **Screenshots:** a change to a screen ends with screenshots at 1280×800, 768×1024 and 375×812
   (see CLAUDE.md, "Show, don't just tell").
