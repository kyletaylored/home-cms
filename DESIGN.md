# Home CMS design system

This file is the rulebook for how Home CMS looks and behaves, on the web app and the mobile app. The
live version, with every token and component rendered, is the **design system page** on the docs site (`/design/`, source in
`apps/site/src/pages/design.astro` and `apps/site/src/components/styleguide/`). It renders the web
app's real components, so it is not part of the app image. Preview it with `pnpm --filter site dev`.
Read both before adding or changing a screen. If you are adding a component, widget or feature, start with
[Building something new](#building-something-new).

- **Tokens:** [`packages/shared/src/design.ts`](packages/shared/src/design.ts). This is the single
  source for colours, member colours, radius, spacing, motion, type, focus ring, status roles, z-index,
  elevation, breakpoints and icon sizes.
- **Web theme:** [`apps/server/src/app/globals.css`](apps/server/src/app/globals.css). It holds the
  same values as CSS variables, and `src/lib/design-tokens.test.ts` fails if the two drift or a
  text colour drops below 4.5:1 contrast.
- **Mobile theme:** [`apps/mobile/tailwind.config.js`](apps/mobile/tailwind.config.js). Its colour
  and radius classes are variables that `components/theme-provider.tsx` sets from the household's theme.
- **Guards:** `apps/server/eslint.config.mjs` rejects the patterns listed under
  [What we don't do](#what-we-dont-do).

## Direction

| | |
| --- | --- |
| **Product** | A shared household screen and phone app where one family plans meals, keeps its calendar and runs chores and rewards, on a server it owns |
| **Character** | Warm, orderly, legible to a kid at arm's length |
| **World** | The kitchen: the fridge door, a paper week planner, recipe cards, a wall calendar |
| **Name** | "Fridge door": white cards and coloured notes on a darker door, with today impossible to miss |
| **Moments** | The week, with today as a solid green column; the things people have to do, filled with their colour; recipe cards with real food photos |
| **Signature** | Whatever someone owns or has to do is filled with their colour and carries their avatar or name |

**The frame is quiet, the content is not.** Page, cards and controls use warm neutrals and one accent, so that three
things stand out, in this order: what day it is, what has to be done and by whom, and the one main action. A screen where
nothing stands out is as wrong as one where everything does.

## Building something new

Work through this list for every new component, widget, page or feature. Each point links to the rule behind it.

1. **Decide what the eye should land on first,** and write it down in one sentence: "Who does what today". Only that gets
   the largest type or the strongest fill. Everything else on the screen steps back.
2. **Put it on a card.** The page is `background`, content sits on `bg-card` without a border, and a row or chip inside the
   card is either filled with its owner's colour or outlined. Never lay text for reading straight on the page except
   headings ([Colour](#colour)).
3. **Say who owns it.** Anything a person owns, does or attends uses `OwnedRow`, or `memberFill(color)` for another shape,
   and shows that person's avatar or name. Things nobody owns are plain and outlined ([Who owns it](#who-owns-it)).
4. **Give the title the most weight.** A card's title is larger and darker than anything listed in it except a date or
   a key figure. Never make a title small, grey or lighter than its contents ([Type](#type)).
5. **One filled button.** The page's main action is the only `variant="default"` button at the top of a daily screen, with
   `size="lg"`, in `PageHeader`. Other actions are outlined, and rare ones go in a "…" menu.
6. **Anything you can press looks pressable** without a pointer over it: a filled or outlined shape, an empty checkbox, or
   an underlined link. It also answers to the pointer, a press and the keyboard ([States](#states)). Text alone is not a button.
7. **Mark today with `DayCard` or `DayHeader`,** and always with the word "Today". Mark something late with `OverdueTag`.
8. **Never by colour alone.** Every fill, tag and state also has a word, an avatar or an icon.
9. **Reuse before you draw.** Look in the [Components](#components) table first. If two screens need the new shape, make it
   a component, add it to that table and give it a specimen on the design page.
10. **Check it** at 1280, 768 and 375px, in light and dark, in kiosk mode, and with one cool theme from Settings >
    Appearance. Then squint at the screenshot: the thing from point 1 should still be the first thing you see.

| You are adding | Start from |
| --- | --- |
| A row someone ticks off | `OwnedRow` with `<Checkbox size="lg">` in `trailing` |
| A row that is only read, such as in a widget | `OwnedRow compact` |
| A big tappable card for children or the kitchen screen | `ChoreCard` |
| Something laid out by day | `DayCard`, `DayHeader`, `DayAddButton`, `weekColumns` |
| A Home widget | `Card` with a `CardTitle`, rows from this table, and one `WidgetLink` at the end |
| A page | `PageBody`, then `PageHeader` with its action, then cards |
| A coloured shape of your own | `memberFill(color)` for a person, `primary-light` for a selection. Nothing else is coloured |
| The same on the phone app | `memberTint(color, colors.card, mode)` and the same token classes |

## Colour

- **One accent per theme (`primary`).** It is the leaf green unless the household picks another. It has two strengths:
  - `primary` for the main button, the current selection, checked boxes and progress.
  - `primary-strong`, with `primary-strong-foreground` on it, for the two large solid areas: the navigation rail (the top
    bar on a phone) and today's column. Don't add a third.
- **Member colour is the only other colour that means anything.** It means "who".
  - Never colour by category. "Meal" versus "Event" versus "Task" is a word, not a colour.
- **Three text roles:**
  - `foreground` for primary text
  - `muted-foreground` for secondary text, meta and captions
  - `primary-text` for accent text
- **Surfaces** step from dark to light, so a card can be seen without a border:
  - `background` for the page, and for a neutral panel or thumbnail inside a card
  - `card` for everything that holds content, and for fields and outlined buttons
  - `secondary` for hover, table headers, tracks and icon tiles. Use it whole: `bg-secondary/40` can't be seen
- **Borders:** cards have none. `border` is a hairline between rows, or around something plain nobody owns. `input` is a
  solid line at 3:1 around every control: fields, outlined buttons, empty checkboxes, poll choices.
- **`destructive`** is for errors, deletes, "avoid" warnings and what is late. Use it as text with a hairline. `OverdueTag` is the
  one solid fill, because someone has to act on it. Never use a pink fill.
- **Contrast:**
  - Text reaches 4.5:1 on its surface in both themes, for every accent and every member's fill. The token tests check this.
  - The edge of a control reaches 3:1.
  - Every `MEMBER_COLORS` entry carries white initials at 4.5:1. Any new swatch must too.
- **Never lower the contrast to make something calmer.** Make it smaller or give it less space.
- **Themes** (`packages/shared/src/theme.ts`): an admin picks the household's look in Settings > Appearance.
  - A theme is a background tone, an accent, corner sizes, and light, dark or each device's own setting. Every colour
    comes from those, and the accent gets darker or lighter until text reaches 4.5:1. Never store or accept CSS for a theme.
  - So use the token classes for every colour and radius. A hardcoded one breaks in every theme but the default.
  - In the phone app, use `useTheme()` where a prop takes a colour instead of a class (icons, placeholders, headers), and
    `bg-scrim` behind a sheet. An opacity on a theme colour (`bg-primary/50`) does nothing there; the token test rejects it.
  - Only the leaf-on-warm default is tuned by hand (`THEME`). New presets go in `THEME_PRESETS`; write our own, and
    don't copy another product's.
- **Member colours in dark:** `<MemberDot>` is brightened there, because the colours are made for white text on top.
- **Dark mode** of the default theme uses the same warm ramp, not blue-grey. Every specimen on the design system page flips
  with its Light/Dark toggle.

### Who owns it

- **Fill it.** `memberFill(color)` mixes the member's colour into `card` (`MEMBER_TINT`: 24% in light, 42% in dark). `OwnedRow`,
  `ChoreCard` and the calendar do this already.
- **Name it.** The fill always comes with the person's avatar or name. On its own it is decoration.
- **Text on a fill is `foreground`,** also the small print. `muted-foreground` and accent text are not checked on it.
- **Nobody owns it** (a meal, a chore anyone can do): `memberFill(null)`, a plain card with a hairline. The word says what it is.
- **Done** takes the fill away and strikes the title through, so what is left to do stands out.
- **`<MemberDot>`** is for places too small for a fill: a legend, a filter chip, a month cell in a widget.

## Type

- **Family:** DM Sans, the existing brand face.
- **Scale (`TYPE_SCALE`):**

  | Use | Size / line height | Tailwind |
  | --- | --- | --- |
  | Meta, counts | 13/18 | `text-xs` |
  | Secondary text | 14/20 | `text-sm` |
  | Body | 15/22 | `text-[15px]`, or `text-sm` in dense UI |
  | Row title | 16 to 17/24 | `text-base font-semibold` (`OwnedRow`) |
  | Card and section title | 20/28 | `text-xl font-bold` (`CardTitle`, `h2`) |
  | Page title | 32/40, 28/36 on a phone | `<PageHeader>` |
  | Date of a day | 32/38 | `<DayHeader>` |
  | Key figure | 30/36 or 36/40 | `text-3xl font-bold tabular-nums` |

- **Weights:** 400 for text, 500 for labels, 600 for the names of things and buttons, 700 for titles, dates and figures.
  Nothing heavier. Size, weight and colour go the same way: a larger thing is never paler than a smaller one beside it.
- **Titles never fade.** `muted-foreground` is for what explains a title, not for the title.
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
- **Radius by size (`RADIUS`; a theme with sharp or round corners changes all three):**
  - tags and badges 6px (`rounded-sm`)
  - controls and buttons 10px (`rounded-md`)
  - cards and panels 14px (`rounded-lg`)

  For nested elements, inner radius = outer radius − padding, and never less than 4px. Avatars and
  dots are round; little else is.
- **Touch targets (`TOUCH_TARGET`):** at least 44px, and 56px in kiosk mode. See Touch under Accessibility for
  how a control gets there.
- **Page layout:**
  - The sidebar rail is 96px. Page padding is `p-4 md:p-8`.
  - Every page sits in `<PageBody>`, which fills the screen: `wide` (boards, grids), `reading` (a recipe, one
    list of rows) or `form` (mostly fields). Don't set a page's `max-w-*` yourself.
  - From 1536px up, the root font size grows (`globals.css`), so size things in rem and they scale with it.
  - Never shrink an app page into a narrow centred column.
  - On phones, nothing scrolls horizontally. The smoke tests check every route at 375px.

## Icons

- **Set:** lucide only. Use `h-4 w-4` inline, `h-5 w-5` for navigation and `h-6 w-6` for standalone touch targets (`ICON_SIZE`). Inside a `Button`, don't add `mr-*`/`ml-*` to an icon: the button supplies the gap.
- **Stroke and colour:** stroke 1.5 to 1.75, coloured by text role (usually `text-muted-foreground`),
  never with their own colours.
- **No emoji as UI decoration:** not in labels, headings, toasts or empty states.
- **User-chosen emoji are data:** the icons a family picks for chores, rewards, lists and members.
  Render them plainly at text size inside a neutral `bg-secondary` box (`bg-card` on a filled card), never on a coloured tile.

### Logo

- The mark is a house with a sprout in it. `BrandMark` (`components/brand-mark.tsx`) draws it in `primary` and
  `primary-foreground`, so it follows the theme. Don't recolour it, put it on a coloured tile or use it as an icon for
  anything else.
- **Sizes:** 40px in the rail and on signed-out cards, 20px beside the household name, 30px in the
  site's header and footer. Never below 16px.
- The tab icon, the mobile app's icons and the site's icons come from `apps/site/src/assets/brand/mark.svg`. Run
  `pnpm --filter site brand` after changing it.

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
- **`prefers-reduced-motion`** turns it all off (see Accessibility).

## Components

Primitives live in `apps/server/src/components/ui/`. They're hand-built shadcn components that carry
these tokens. **Never overwrite them with `shadcn add --overwrite`** (see AGENTS.md rule 8). Shared
patterns:

| Component | Path | Use it for |
| --- | --- | --- |
| `PageHeader` | `components/page-header.tsx` | The top of every page: title, optional description, at most one primary and one secondary action, both `size="lg"` |
| `OwnedRow` | `components/owned-row.tsx` | One thing someone has to do or go to: avatar, title, meta and one control, filled with their colour |
| `memberFill` | `components/member-fill.ts` | The same fill for another shape. Spread its `className` and `style` |
| `PRESSABLE` | `components/owned-row.tsx` | Hover, press and focus classes for a filled row or card that is a button |
| `DayCard`, `DayHeader`, `DayAddButton` | `components/day.tsx` | One day of a week. Today is the solid card with the word "Today" |
| `ScrollToToday` | `components/scroll-to-today.tsx` | Opens a stacked week at today on a phone |
| `OverdueTag` | `components/overdue-tag.tsx` | "Overdue", in words, an icon and a solid fill |
| `WidgetLink` | `components/dashboard/widget-link.tsx` | The one link at the end of a Home widget |
| `PageBody` | `components/page-body.tsx` | The width of every app page: `wide`, `reading` or `form` |
| `Breadcrumbs` | `components/breadcrumbs.tsx` | The way back from any page below a main section. Pass `parent` to `PageHeader`; use it directly only above a hero image |
| `StarterPackPicker` | `components/starter-pack-picker.tsx` | Ready-made content (`STARTER_PACKS` in `@home-cms/shared`). Offer whole packs first and single items second; never a wall of pills |
| `MemberDot` | `components/member-dot.tsx` | "Who" where a fill doesn't fit. Pass `null` for unowned items to get the neutral dot |
| `EmptyState` | `components/empty-state.tsx` | Any section with nothing in it: first use, filtered, all done, unavailable, no permission |
| `UserAvatar` | `components/user-avatar.tsx` | Login users' photos, Gravatar or initials |
| `Card` | `components/ui/card.tsx` | Every group of content. No border, no shadow, no hover lift: the darker page shows its edge |
| `Badge` | `components/ui/badge.tsx` | Quiet tags. Use `outline` or `secondary`; `destructive` is text with a hairline |
| `itemColor`, `itemMeta` | `lib/calendar/item-meta.ts` | How a calendar item is coloured and described, everywhere it appears |

The full index is the Component index section of the design system page, with code, props and when to use each one. Also: `Textarea` (`components/ui/textarea.tsx`, matches `Input`) and `Field` (`components/ui/field.tsx`, see Forms).

### Navigation

- **Desktop and landscape:** a left rail grouped by what a family does: Home / Calendar, Planner /
  Recipes, Shopping, Lists / Chores, Rewards, Family. Settings sits at the bottom of the rail. The rail is
  `primary-strong` with light labels, and the current page is the inverse: a light tile with accent text.
- **Phone:** four daily tabs (Home, Calendar, Planner, Chores) plus "More". Kiosk mode shows its
  trimmed set as tabs.

## Status, layers and focus

Source: `SEMANTIC`, `Z_INDEX`, `ELEVATION`, `BREAKPOINTS`, `ICON_SIZE` and `FOCUS_RING` in `design.ts`. The
token test fails if a primitive's focus ring, the overlay z-indexes or the breakpoints drift from them.

**Semantic roles** reuse existing colours. There are no new hues.

| Role | Treatment | Icon |
| --- | --- | --- |
| Success | `primary-text` on `primary-light` | Check |
| Error | `destructive` text, with a hairline on the field | CircleAlert |
| Warning | `foreground` text | TriangleAlert |
| Info | `foreground` text | Info |

Every status has an icon and words, so none depends on colour.

**Elevation:** only floating layers get a shadow. On the page, depth comes from the step between `background` and `card`, not from
borders or shadows. Popovers, menus, select lists and tooltips get `shadow-sm`. Dialogs, sheets and
toasts get `shadow-lg`.

**Z-index** (use a step, never a new number):

| Step | Value | Used by |
| --- | --- | --- |
| base | 0 | Page content |
| sticky | 10 | Phone tab bar, the dashboard's editing bar, in-card overlays, autocomplete lists |
| dropdown | 20 | Menus hanging off a control |
| overlay | 50 | Select menu, dropdown and context menus, popovers, tooltips, notification panel, dialogs, sheets and their backdrops. Menus, popovers and tooltips sit here so they work inside an open dialog |
| toast | 100 | Toasts, above any open dialog |

**Breakpoints:** the Tailwind defaults, `sm` 640, `md` 768, `lg` 1024, `xl` 1280.

**Icon sizes:** 16px (`h-4`) inline beside text, 20px (`h-5`) in navigation, 24px (`h-6`) for standalone
touch targets.

**Focus ring (`FOCUS_RING`):** every focusable control shows `focus-visible:ring-2 ring-ring` with
`ring-offset-2 ring-offset-background`, on keyboard focus only. This covers Button, Input, Textarea, Select
trigger, Checkbox, Switch, Slider thumb and Tabs trigger. Don't remove an outline without putting this ring
in its place.

## States

Each interactive component has the states below, shown side by side in the **States** section of the design
system page (hover, focus and active are simulated there with the same classes the component applies).

| State | How it looks |
| --- | --- |
| Default | The resting style |
| Hover | A colour step on buttons and rows. A filled row gets a 2px inner edge (`PRESSABLE`), because its colour is taken. Inputs, checkboxes, switches, tabs and sliders have no separate hover style |
| Focus-visible | The focus ring above |
| Active | Buttons take the hover colour and press down to a 0.97 scale, rows to 0.99 (`PRESSABLE`). A finger never hovers, so this is all it sees: give everything pressable an `active:` style |
| Disabled | 50% opacity, no pointer events, skipped by the keyboard. Explain why in nearby text |
| Loading | `<Button loading>`: a centred spinner at the same width, `aria-busy` and `aria-disabled`; clicks are ignored but focus stays, and the label keeps the accessible name |
| Selected | The primary fill (checkbox, switch) or the `card` pill with semibold text (tab). Indeterminate checkboxes show a minus |
| Invalid | `aria-invalid` gives a destructive border (inputs, select, switch). Pair it with an inline message |
| Read-only | Looks like a normal field, takes focus and is submitted. Only text inputs have it |

Colour and icon pickers follow the button rules: a focus ring, a dimmed disabled state and `aria-pressed` on
the chosen swatch or icon. A disabled slider is dimmed as a whole.

## Forms

- **One `Field` per input** (`components/ui/field.tsx`): label, control, helper text, error and an optional
  character counter. It wires `htmlFor`, `aria-describedby`, `aria-invalid` and `aria-required`, and shows the
  word "Required" in the label row rather than an asterisk or a colour.
- **Validate on submit,** then clear each error as the user fixes that field. Focus moves to the first
  invalid field. Errors say how to fix the problem.
- **Save feedback:** the main button shows `loading`; success is a short message with a check; a server
  failure keeps what was typed, says so, and offers "Try again".
- **Disabled versus read-only:** disabled is dimmed and skipped; read-only looks normal, takes focus and is
  submitted.
- **Not yet true in the app:** existing forms lay out label and control by hand, and a few use raw
  `<textarea>`. They move to `Field` and `Textarea` one screen at a time.

## Inputs

- **Search:** `SearchInput` finds things in a list that is already on the page. It always has an
  `aria-label`, because it has no visible label. Esc (outside overlays) and the clear button both
  empty it, and the clear button hands focus back to the field. Inside a dialog or popover Esc closes the
  overlay instead, because Radix handles it first. Search as the user types unless the search is expensive; then
  submit on Enter.
- **Search results never resize what holds them.** A list of matches opens over the page or dialog (`Combobox`, or a
  `Popover` with `Command`), and a dialog that is itself a list keeps one height while you type.
- **Combobox:** use `Combobox` when a Select would be too long, roughly past seven options. It is a button
  with `role="combobox"` that opens a filterable list and works from the keyboard alone. Put it inside
  `Field` and spread Field's control props. For a server search, pass `onSearchChange`, debounce in the
  caller and set `loading`. The empty state says what to do next ("No matches. Try another spelling").
- **Dates and times** use the native `<Input type="date">`, `"time"` and `"datetime-local"`. There is no
  custom calendar: the phone's own picker is better on a phone. Store dates as `YYYY-MM-DD`; a
  `datetime-local` value has no time zone, so convert on save. Bound the range with `min` and `max`.
- **Image upload:** `ImageUpload` is for every photo a person picks, recipe photos (wide) and avatars
  (round). Limits match the API: JPEG, PNG or WebP, up to 5 MB, checked before `onSelect`. It never calls
  the API itself; the screen uploads and reports `status`, `progress` and `error`. The empty state is a
  button at least 56px tall. A failed upload leaves the previous image in place.
- **Filter chips:** `FilterChip` narrows a list by several things at once. Each chip is a button with
  `aria-pressed`, and a pressed chip changes fill and text, so state never rests on colour. Wrap chips in
  `FilterChipGroup`, which labels the group and shows "Clear filters" while any chip is on. Member chips
  carry that person's `<MemberDot>`; tag chips carry none. Choosing exactly one thing is a radio group or
  tabs, not chips. Kiosk and Kids Mode use `size="kiosk"` (56px).

## Data display

- **Avatars:** `UserAvatar` always takes the name. If the image is missing or fails to load, the initials
  show on the member's colour (`color`) or the leaf green. `AvatarGroup` overlaps up to four avatars with a
  background ring, then "+N"; the group is one `role="img"` whose accessible name lists everyone.
- **List items:** `ListItem` is one row: a leading `MemberDot`, avatar or icon, a title, secondary text and
  trailing meta. Static rows are a `div`; interactive rows are a link or button with the hover step and
  focus ring, and never nest another control. Kiosk and Kids Mode rows are 56px.
- **Tables:** `Table` compares columns of the same kind of thing. A `card` with no shadow and a
  `secondary` header row. Numbers use `numeric` (right-aligned, `tabular-nums`) in head and cells. An empty table
  keeps its header and shows one `TableEmpty` row with the next step. On a phone it scrolls sideways inside
  its own card, never the page; two columns or fewer should be list items instead.
- **Pagination:** `Pagination` matches the API envelope (1-based `page`, `limit`, `total`; pages are
  `pageCount(total, limit)`). First, last, current and its neighbours, with an ellipsis for gaps;
  `aria-current="page"` on the current one. Below `sm` it becomes "Page N of M" with 44px buttons.
- **Skeleton:** matches the final layout (same heights, widths and count) so nothing jumps, pulses only
  without reduced motion, and is `aria-hidden`; the loading region carries `aria-busy` and a text label.
- **Progress:** determinate only. Show the value as text beside the bar (`label`, `valueText`). When the
  amount is unknown, use a skeleton, not an invented percentage.

## Feedback

**Toast is temporary, Alert persists, Badge is metadata.** A toast confirms an action, an alert is
something the user must see or act on, a badge labels an item.

- **Alert** (`components/ui/alert.tsx`): `info`, `success`, `warning` and `error`, using the semantic roles
  above. Every alert has an icon and words, can carry one action ("Try again") and can be dismissible.
  Errors use `role="alert"`, the rest `role="status"`. An error that blocks work is never dismissible.
- **Toast:** leaves by itself after five seconds (hover or focus pauses it). Variants are `success`,
  `destructive` (destructive text and a hairline, never a fill) and `info`, each with an icon. Say what
  happened in a few words, offer at most one action such as Undo, and keep the Dismiss button. Errors
  announce assertively, the rest politely. A toast is never the only place an error shows.
- **Empty states:** `EmptyState` says what is empty and what to do next, with one action at most. Set the
  reason with `variant`; each has its own icon:
  - `first-use`: nothing exists yet. Invite the first one with a single action ("Add a chore").
  - `filtered`: filters hide everything. Say so and offer "Clear filters".
  - `all-done`: everything is complete. Calm, no action, and the only variant with the accent.
  - `unavailable`: a feature is off or loading failed. Say which and offer "Try again"; a polite `role="status"` (a static alert present on load is not announced).
  - `no-permission`: say who can ("Ask a parent to add rewards"). Don't show a disabled button instead.

  Without a `variant` it is a plain panel. No dashed boxes, no illustrations, no exclamation marks.

## Overlays

All overlays use the focus ring, the elevation and the overlay z-index step; none adds a colour.

- **Dialog:** for a form or a choice, always with a title. Radix traps focus, closes on Esc and returns
  focus to the trigger. Below 640px it rises from the bottom as a sheet; from `sm` it is centred. Width overrides use the `sm:` prefix (e.g. `sm:max-w-2xl`), because the base caps width at `sm:max-w-lg`. Use
  `Sheet side="bottom"` for a bottom panel at every width.
- **Confirmation:** `AlertDialog` for anything that can't be undone. Name the thing, say it can't be
  undone, and label the action with what it does ("Delete chore", never "OK"). The action is
  `variant="destructive"`; focus starts on Cancel, and neither Esc nor the backdrop confirms.
- **Dropdown menu:** opened from a visible button; an icon-only trigger needs an `aria-label`. Arrow keys,
  Home, End and typeahead move; Esc closes and returns focus. Delete goes last, after a separator, as
  destructive text with an icon, no fill. Rows grow to 44px on touch screens.
- **Context menu:** a pointer shortcut (right click or long press). Every action in it must also be
  reachable another way, such as a dropdown on the same item.
- **Tooltip:** a hover and focus label for an icon-only control, never essential information, because
  touch can't hover. `Tooltip` wraps its own provider.
- **Popover:** opened by a click or tap, closed by Esc or an outside click, for interactive content.
- **InfoTooltip:** the touch-friendly explain-this beside a form label, toggled by tap or focus. Keep it for
  hints that must work on a tablet; it is not a hover tooltip.

## Product patterns

These describe the real screens. Each has a section on the design page with screenshots at 1280, 768
and 375 px, captured from the demo data by `pnpm --filter server e2e:screens`, and specimens of the
components the screen is built from. The specimens are the shipped components, never a copy of the
screen.

### App shell and navigation

- Every signed-in screen sits in one frame: a left rail and top bar on a tablet or desktop, a top bar and
  a bottom bar on a phone. The layout picks by screen orientation unless someone forces one in Settings.
- The rail groups links by what a family does and keeps Settings last. Admin-only links are hidden for
  everyone else, not disabled.
- The current page is a light tile with accent text and `aria-current="page"`. A child page keeps
  its parent lit. The label always stays beside the icon.
- The phone bar holds four daily tabs and More: five targets at least 56px tall, which is what fits at
  375px. Everything else goes in More, and More shows as current when the current page is inside it.
- Kiosk mode shows five links, 64px targets, and no Settings, More or Log out: one stray tap must not sign the
  shared screen out.

### Recipe card

- A card is a photo, a name, a few facts and anyone who won't eat it. The name is the only link.
- Every card has the same shape. With no photo, or a photo that fails to load, the frame stays and says
  so in words.
- A photo frame has a fixed height and the full width, with `object-cover` centred. A portrait photo
  loses its top and bottom, never its middle.
- Favourite, selected, in the planner and incomplete each get an icon and words. None relies on colour
  alone, and none uses a member colour.
- A menu is passed in. It holds Edit and Delete, with Delete last.
- Loading uses `RecipeCardSkeleton`, which has the same frame as the card.

### Recipe detail

- Order: photo, name, facts, avoidance flags, ingredients, steps, ratings.
- Flags sit before the ingredients, so nobody starts cooking before seeing them.
- Facts sit in one wrapping row, each with an icon and a word. "Added by" uses the person's name.
- Ingredients are split into need to buy and probably have, with counts.
- Steps are numbered paragraphs. An empty list says "No instructions yet."

### Recipe form

- One column. Only the name is required, and Save waits for it.
- Every control has a label, even when a placeholder says the same.
- Food groups are filter chips that show their pressed state. They carry no member colour.
- Ingredients come from catalogue search. Picking one adds a row with a quantity and an optional
  component. If search fails, it says "No matches".

### Shopping list

- The week's groceries come in two groups: need to buy, and check the pantry.
- Every row is at least 56px tall, and the whole row is the tap target.
- A picked-up item gets a filled box and struck-through text. The header counts how many are picked up.
- A group with nothing in it says so in one line and keeps its header.

### Calendar and planner

- Colour means a person. Each item is filled with its owner's colour, and its meta line carries their name. Meals are plain.
- Today is a solid accent column with the word "Today", 1.7 times as wide as the others when all seven are side by side.
  Its dates and labels are light, and what is planned sits on it in cards. Past dates are muted.
- The weekday is small, the date large. A day that starts with its number can be found from across the kitchen.
- A planned meal shows its photo when the recipe has one. Today's photo and name are larger.
- Done tasks and chores are struck through. Only events open on tap.
- An empty day says "No events" or "Nothing planned". Every day ends with an outlined button that says what it adds.
- The main action is filled ("Add event", "Fill my week"). Export, publish and digitize are in the "…" menu.
- On a phone the seven planner columns stack into one list, one card per day. A tablet shows four per row, so meal
  names stay readable. On a phone the page opens at today.
- Dragging a meal to another day is a mouse shortcut. The button beside each meal moves or removes it by tap.
- In month view, a tap anywhere in a day opens that day. With a mouse, an event chip opens the event.

### Chores

- Children see today's chores as 96px cards, grouped by person and filled with that person's colour. Parents manage the list
  on its own page.
- A 40px empty box on the right says the card can be ticked. One tap marks it done: the fill goes, the name is struck
  through, the box fills, and it can't be tapped again.
- Every group names its person: avatar, name and count. Chores nobody owns go under Anyone.
- Nothing due uses an empty state. Loading uses skeletons of the same height.
- Spending points or cash asks a parent for the PIN. PIN keys are 56px tall.

### Tasks and Home widgets

- A task is an `OwnedRow`: the owner's avatar, a title of 16px or more, when it is due and whose it is, and a 32px tick box on the
  right. Late tasks come first and carry `OverdueTag`.
- A widget has one bold title and shows what it is about as filled rows, a figure of 30px or more, or a photo. A widget that is
  a list of grey text lines isn't finished.
- The time and the temperature are key figures. The clock has no visible title: the time says what it is.
- Home's header carries the full date.

### Rewards

- A balance card is filled with the member's colour, with the points as a key figure. It shows the name, Kid or Parent, points and cash. A kid also gets a progress bar toward
  the next reward, with the numbers in words.
- Retiring a reward hides it and can be undone, so it doesn't ask. Delete asks first.
- Dashboard balances and the leaderboard show initials and a name, never colour alone.

### Family management

- A member is a colour plus a name or initials, together. A dot only appears beside a name.
- Removing a member names them and says their avoidances and assignments go too.
- Deleting a login never deletes the person.

### Settings

- One narrow column of cards under a `PageHeader`. Each card has a short title, one line of context,
  then its controls.
- A control saves when it changes and a toast confirms. While it saves, the control is disabled, never
  hidden.
- Never show a saved secret. A badge says it is saved, and the person can replace it. A failed save shows
  an inline error beside the field.
- Irreversible actions go last, in a `tone="danger"` card, one row each, behind a type-to-confirm dialog.

### Search results

- There is no search page. Search happens in the recipe filters and the ingredient picker, and both
  follow this.
- Echo the query back with the count: "2 recipes for “lemon”".
- No results names the query and gives one hint and one way out. It is never a blank area.
- Loading uses skeleton rows that hold the layout, plus a "Searching" status line.
- Search as you type, and let Esc or the clear button empty the box.

### Notifications

Pick by how long the message matters:

- **Toast:** the result of what you just did. It leaves after five seconds.
- **Alert:** a condition on the page that stays until it's fixed.
- **Bell:** something that happened while you were away, for one person. It never pops up. A new kind needs an entry in
  `NOTIFICATION_KINDS` (`@home-cms/shared`), so people can turn it off. Leave it off by default unless someone has to act.
- **Dashboard item:** something worth a glance, always on the home screen.
- **Empty state or badge:** a quiet label that never interrupts.

### Confirmation flows

- Ask only before something that can't be undone. Reversible actions don't ask.
- The title names the thing. The text says what goes with it and that it can't be undone. The button
  says what it does ("Delete chore") in the destructive style, and Cancel has focus first.
  `ConfirmDelete` does all of this.
- Spending a balance asks for the PIN instead.

### Onboarding and sign-in

- Signed-out screens are one centred `AuthCard` on the quiet background: the logo mark, a sentence-case
  title, an optional line, then the form.
- Labels sit above fields. The main action is a full-width button, disabled until the form can be sent,
  with a spinner while it sends.
- Errors show in an alert above the fields: what failed, then what to do. A confirmation shows in a
  success alert.
- Setup runs in four short steps and says where you are. Back is the outline button, Next the primary.
- Optional fields say so in their helper text.

### Offline and errors

- Four layers: an inline error for a failed action, an unavailable state for one section that didn't
  load, an error boundary for a page, and the not-found page.
- Every route group has an error boundary, so a failure stays inside the shell. It says what happened
  and offers Try again. Its `error.tsx` renders `RouteError` (`components/route-error.tsx`).
- An error page never shows the error's own message or stack. It shows a plain sentence, and the error
  code from the server log when there is one.
- A failed save keeps what the person typed and shows the reason in an alert. A toast alone is not enough.
- Loading uses a skeleton the size of the content, with `aria-busy` and a Loading label. No spinner
  covers the page.
- There is no offline screen yet. Don't invent one per screen.

## Accessibility

- **Contract per component:** keyboard keys, accessible name and ARIA are tabulated in the Accessibility
  section of the design system page. The rules that matter most:
  - Icon-only buttons (`size="icon"`) must have an `aria-label`.
  - Every input has a visible label. A placeholder is never the label.
  - Dialogs need a title. Radix handles focus trapping and returning focus.
  - Sliders get an `aria-label` and show their value in text as well.
- **Focus:** the ring above, never removed.
- **Reduced motion:** `globals.css` has a `prefers-reduced-motion: reduce` block that runs animations once in
  0.01ms and turns transitions off. A loading spinner holds still, so busy state is also `aria-busy`.
- **Errors:** inline text with an icon, `role="alert"`, and `aria-invalid` on the field. A toast is never the
  only place an error shows.
- **Non-colour status:** a person is a fill, avatar or dot plus their name or initials; a warning is an icon plus words.
- **Contrast:** text reaches 4.5:1 (AA) in both themes. The token test checks it.
- **Touch:** 44px targets when the main pointer is a finger, 56px in kiosk mode and Kids Mode. With a mouse,
  controls keep their compact size (`Button` is 40px).
  - The primitives do this themselves with the `--touch-target` variable from `globals.css`. A hand-built control
    adds `min-h-(--touch-target)`, plus `min-w-(--touch-target)` if it is an icon. Don't write 44 or 56 yourself.
  - A control that should stay small (checkbox, switch, remove badge) gets a bigger invisible hit area from an
    `after:` box, not a bigger face.
  - Whatever a drag, hover or right-click does must also work with a tap.
  - `e2e/touch.spec.ts` measures every control on the listed screens at both sizes. Add new screens and dialogs to
    `TOUCH_SCREENS` in `e2e/touch-targets.ts`.

## Responsive

Page layouts follow the **viewport** breakpoints; they don't respond to their container. This is what the
app does now:

| Area | Behaviour |
| --- | --- |
| Card grids | Recipes: 1 column, 2 from `sm`, 3 from `lg`. Planner: 1 column, 4 from `md`, 7 from `xl`. Calendar week: 1, 2 from `sm`, 4 from `lg`, 7 from `xl` |
| Buttons | Rows wrap. A form's main action is `w-full sm:w-auto` |
| Form controls | 40px high with 14px text for a mouse. 44px with 16px text on touch screens (iOS Safari zooms into smaller text), 56px in kiosk mode. The pointer decides, not the width |
| Calendar and planner | Week and planner stack to one column on phones. Month keeps seven columns and scrolls sideways inside its card. Agenda is a view the user picks |
| Navigation | Left rail from `md`. Below it, a header and a bottom bar of four tabs plus "More", which opens a sheet |
| Overflow | Wide content scrolls inside its own card; the page never scrolls sideways |

The design system page shows any section at a real phone, tablet or desktop width with "Preview sizes".

## What we don't do

The design cleanup in #69 removed these patterns, and lint rejects them in `apps/server/src`. Use the
replacement instead.

| Don't | Do |
| --- | --- |
| `uppercase tracking-wide` labels (MON, DINNER) | Sentence case, `text-xs text-muted-foreground` |
| Coloured edge bars (`border-l-4`, `border-t-4`) | A whole fill: `memberFill` for a person, `DayCard` for today |
| Tailwind palette colours (`bg-indigo-500`, `text-amber-800`) | Theme tokens: `primary`, `muted-foreground`, `secondary`, `destructive` |
| `font-extrabold`, `font-black` | `font-bold`, for titles, dates and figures only |
| `transition-all` | `transition-colors`, `transition-[transform,opacity]` |
| Gradients on surfaces, `animate-ping`/`bounce`, `hover:scale-*` | Solid surfaces and a colour step on hover |
| `#6366f1` or any hardcoded member fallback | `DEFAULT_MEMBER_COLOR` |

These also aren't linted, so watch for them in review:

- a card whose border is the only thing that shows its edge
- a list of plain text lines where each line is something to do
- a title that is smaller or paler than what is under it
- `/40`-style fades of `secondary`, and dashed boxes (only `ImageUpload`'s drop area has one)
- a second filled button in a page header
- emoji decoration
- pills for counts (use plain `tabular-nums` text)
- ISO dates
- greetings and exclamation marks
- placeholder boxes with a stock icon (a missing photo keeps its slot with a quiet "No photo yet")
- a new colour that means a category

## Changing the system

1. **Tokens:** change the value in `packages/shared/src/design.ts`, mirror colours and `--radius` in
   `globals.css`, and run the server tests (the token test checks both, and the other radii). Rebuild shared for mobile.
2. **New pattern:** a pattern that appears on two or more screens becomes a component in
   `components/`, gets a row in the table above, and gets a specimen in
   `apps/site/src/components/styleguide/`. It also gets:
   - an entry in `component-guide.ts` there: what it's for, when to use something else, its accessibility and what it is
     related to. Set `status: "experimental"` while it may still change, or `"planned"` before it is built
   - an example in `component-examples.tsx`. Its props are read from the component, so describe them there with `/** … */`
3. **Screenshots:** a change to a screen ends with screenshots at 1280×800, 768×1024 and 375×812
   (see AGENTS.md, "Show, don't just tell").
4. **Changelog:** a changed rule, token or shared component gets a line in `changelog-section.tsx`.
5. **Quality gates:** a change to the system or to a screen isn't done until it has been checked against
   all of these:
   - light and dark themes
   - 375, 768 and 1280px widths
   - keyboard only, and with a screen reader for anything new that moves focus or announces
   - WCAG AA contrast
   - every state in the States table, including disabled, loading and invalid
   - a `/design/` specimen with its usage rule, and a guide entry
   - tests: the token test for a token, a component test or a smoke route for behaviour
   - screenshot coverage at the three widths (rule 3)
   - the before and after pictures of the design system page. The "Design pictures" job makes them for each pull request
     that touches the design and lists what looks different. It never fails because of a difference: check that each one is
     meant. To do the same on your computer:
     1. On `main`: `pnpm --filter site build`, then `pnpm --filter server design:before`
     2. On your branch: `pnpm --filter site build`, then `pnpm --filter server design:compare`
