import { Section } from "./specimen";

// Newest first. Add a line when a rule, a token or a shared component changes, in the same pull request.
// `pr` is the pull request with the pictures.
const CHANGES: { date: string; title: string; changes: string[]; pr: number }[] = [
  {
    date: "2026-12-31",
    title: "A guide for every component",
    changes: [
      "The component index is searchable, and shows each component's code, props, accessibility and when to use something else.",
      "Any section can be previewed at phone, tablet and desktop width, in light and dark.",
      "The token inspector names the tokens of anything on the page.",
    ],
    pr: 330,
  },
  {
    date: "2026-12-30",
    title: "The Fridge door look",
    changes: [
      "White cards on a darker page. Cards have no border; controls have a clear edge.",
      "Tasks, chores and events are filled with their owner's colour: OwnedRow, memberFill.",
      "Today is one solid column, with larger dates: DayCard, DayHeader, DayAddButton, ScrollToToday.",
      "Late things say Overdue: OverdueTag.",
      "The navigation rail is green, with its labels always visible.",
    ],
    pr: 325,
  },
  {
    date: "2026-12-30",
    title: "Household themes in the phone app",
    changes: ["The phone app follows the household's theme, with the same colours as the web app."],
    pr: 310,
  },
  {
    date: "2026-12-30",
    title: "Household themes",
    changes: ["A household picks a background tone, an accent and corner sizes. Token classes follow by themselves."],
    pr: 309,
  },
  {
    date: "2026-12-25",
    title: "The phone app uses the shared tokens",
    changes: ["Colours, member colours and corners come from the same file as the web app's."],
    pr: 177,
  },
  {
    date: "2026-12-24",
    title: "Product patterns",
    changes: ["Sections for the app's real screens, each with pictures at three widths."],
    pr: 86,
  },
  {
    date: "2026-12-17",
    title: "The missing components",
    changes: [
      "Added SearchInput, Combobox, ImageUpload, FilterChip, Alert, Table and more.",
      "Dialogs rise from the bottom on a phone.",
      "Toasts have success, error and info variants with icons.",
    ],
    pr: 83,
  },
  {
    date: "2026-12-16",
    title: "States, forms and accessibility",
    changes: [
      "Every control has the same 2px focus ring.",
      "Buttons have a loading state, and space their own icons.",
      "Tokens for status, layers, elevation, breakpoints and icon sizes.",
    ],
    pr: 81,
  },
  {
    date: "2026-12-15",
    title: "First version",
    changes: ["Shared tokens, the rules in DESIGN.md, and this page."],
    pr: 75,
  },
];

const day = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function ChangelogSection() {
  return (
    <Section id="changelog" title="Changelog" description="What changed in the design system, newest first." preview={false}>
      <ol className="divide-y rounded-lg border bg-card">
        {CHANGES.map(({ date, title, changes, pr }) => (
          <li key={pr} className="grid gap-x-4 gap-y-1 p-4 md:grid-cols-[1fr_3fr]">
            <time dateTime={date} className="text-sm text-muted-foreground">
              {day.format(new Date(date))}
            </time>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold">{title}</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
              <a
                href={`https://github.com/kyletaylored/home-cms/pull/${pr}`}
                className="mt-2 inline-block text-sm text-primary-text underline underline-offset-4"
              >
                Pull request {pr}
              </a>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
