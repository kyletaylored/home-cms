import type { Page } from "@playwright/test";

/** One control that is too small to tap, or a text field that makes iOS Safari zoom in. */
export interface TouchProblem {
  /** A short description of the control: tag, accessible name and classes are enough to find it. */
  control: string;
  width: number;
  height: number;
  /** Set for a text field with a font under 16px. */
  fontSize?: number;
}

/**
 * Measures every visible control on the page (or in the open dialog, menu or list, which is all a finger can
 * reach while one is open) and returns the ones smaller than `min` CSS pixels either way, plus text fields under
 * 16px, which iOS Safari zooms into on focus.
 *
 * What counts is the area that reacts to a finger, not the painted box:
 * - A control inside or tied to a `<label>` gets the label's box, because tapping the label works.
 * - A small control may extend its hit area with a pseudo-element, so anything under `min` is probed with
 *   elementFromPoint outward from its centre.
 * - A control whose centre is covered by something else counts as 0x0, however big it is.
 *
 * Skipped, as in WCAG 2.5.8: disabled controls, visually hidden ones, and links inside a line of text.
 */
export async function findTouchProblems(page: Page, min: number, layer?: string): Promise<TouchProblem[]> {
  return page.evaluate(({ minSize, layer }) => {
    const SELECTOR = [
      "a[href]",
      "button",
      "input:not([type=hidden])",
      "select",
      "textarea",
      "summary",
      ...["button", "link", "checkbox", "switch", "tab", "option", "menuitem", "combobox", "slider"].map((r) => `[role=${r}]`),
    ].join(",");
    const TEXT_FIELD =
      "select, textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=hidden])";
    const TOLERANCE = 0.5; // sub-pixel layout

    const layers = document.querySelectorAll<HTMLElement>("[role=dialog], [role=alertdialog], [role=menu], [role=listbox]");
    const root: ParentNode = layer ? document.querySelector(layer)! : layers.length > 0 ? layers[layers.length - 1] : document;

    const describe = (el: Element) => {
      const name = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
      const hint = el.getAttribute("placeholder") ?? el.getAttribute("type") ?? el.getAttribute("role") ?? "";
      return `<${el.tagName.toLowerCase()}> "${name || hint}"`;
    };

    const inSentence = (el: Element) => {
      if (el.tagName !== "A" || getComputedStyle(el).display !== "inline") return false;
      const around = (el.parentElement?.textContent ?? "").trim();
      return around.length > (el.textContent ?? "").trim().length;
    };

    // How far from the centre a tap still lands on the control, in one direction.
    const reach = (hits: (x: number, y: number) => boolean, cx: number, cy: number, dx: number, dy: number) => {
      let n = 0;
      while (n < minSize && hits(cx + dx * (n + 1), cy + dy * (n + 1))) n++;
      return n;
    };

    const problems: Array<{ control: string; width: number; height: number; fontSize?: number }> = [];
    for (const el of root.querySelectorAll<HTMLElement>(SELECTOR)) {
      const style = getComputedStyle(el);
      if (el.matches(":disabled, [aria-disabled=true], [data-disabled]") || style.pointerEvents === "none") continue;
      if (el.closest("[aria-hidden=true], [inert]") || !el.checkVisibility({ visibilityProperty: true })) continue;
      const own = el.getBoundingClientRect();
      if (own.width <= 1 || own.height <= 1) continue; // visually hidden
      if (inSentence(el)) continue;

      const labels = [...((el as HTMLInputElement).labels ?? [])];
      const boxes = [own, ...labels.map((l) => l.getBoundingClientRect())];
      let { width, height } = boxes.reduce((a, b) => (Math.min(b.width, b.height) > Math.min(a.width, a.height) ? b : a));

      el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const hits = (x: number, y: number) => {
        const at = document.elementFromPoint(x, y);
        return at !== null && (el.contains(at) || labels.some((l) => l.contains(at)));
      };
      if (!hits(cx, cy)) {
        width = height = 0; // covered: whatever its size, a tap lands on something else
      } else if (width < minSize - TOLERANCE || height < minSize - TOLERANCE) {
        width = Math.max(width, reach(hits, cx, cy, -1, 0) + reach(hits, cx, cy, 1, 0) + 1);
        height = Math.max(height, reach(hits, cx, cy, 0, -1) + reach(hits, cx, cy, 0, 1) + 1);
      }

      const fontSize = el.matches(TEXT_FIELD) ? parseFloat(style.fontSize) : undefined;
      const tooSmall = width < minSize - TOLERANCE || height < minSize - TOLERANCE;
      const zooms = fontSize !== undefined && fontSize < 16;
      if (tooSmall || zooms) {
        problems.push({
          control: describe(el),
          width: Math.round(width),
          height: Math.round(height),
          ...(zooms ? { fontSize } : {}),
        });
      }
    }
    return problems;
  }, { minSize: min, layer });
}

/** One line per problem, so a failing test names the control. */
export function formatTouchProblems(problems: TouchProblem[]): string[] {
  return problems.map((p) => `${p.control} ${p.width}x${p.height}${p.fontSize ? ` text ${p.fontSize}px` : ""}`);
}

/** A screen as a finger finds it: a route, and optionally the taps that open a dialog, menu or tab on it. */
export interface TouchScreen {
  name: string;
  path: string;
  open?: (page: Page) => Promise<void>;
  /** Selector of an open panel that isn't a dialog: only what is inside it is measured, since it covers the rest. */
  layer?: string;
  /** False when kiosk mode blocks the route or has no link to it. */
  kiosk?: boolean;
  signedOut?: boolean;
}

const tapButton = (name: string | RegExp) => (page: Page) =>
  page.getByRole("button", typeof name === "string" ? { name, exact: true } : { name }).first().click();

/** Taps a button and waits for the dialog, so a dialog that stops opening fails instead of measuring the page. */
const openDialog = (name: string | RegExp) => async (page: Page) => {
  await tapButton(name)(page);
  await page.getByRole("dialog").waitFor();
};

const openFromMenu = (menu: string, item: string) => async (page: Page) => {
  await tapButton(menu)(page);
  await page.getByRole("menuitem", { name: item }).tap();
  await page.getByRole("dialog").waitFor();
};

/** Every route in docs/qa/browser-checklist.md, plus the dialogs and views reached from them. */
export const TOUCH_SCREENS: TouchScreen[] = [
  { name: "login", path: "/login", signedOut: true },
  { name: "forgot password", path: "/forgot-password", signedOut: true },
  { name: "dashboard", path: "/dashboard" },
  { name: "dashboard, editing widgets", path: "/dashboard", kiosk: false, open: async (page) => {
      await tapButton("Edit widgets")(page);
      await page.getByRole("button", { name: "Done", exact: true }).waitFor();
    } },
  { name: "notifications", path: "/dashboard", open: async (page) => {
      await tapButton("Notifications")(page);
      await page.getByText("Notifications", { exact: true }).waitFor();
    }, layer: '[aria-label="Notifications"] + div' },
  { name: "planner", path: "/planner" },
  { name: "planner, add a meal", path: "/planner", open: openDialog(/^Add a meal for/) },
  { name: "planner, move a meal", path: "/planner", open: openDialog(/^Move or remove/) },
  { name: "recipes", path: "/recipes" },
  {
    name: "recipe detail",
    path: "/recipes",
    open: async (page) => {
      await page.locator('main a[href^="/recipes/"]:not([href="/recipes/new"]):not([href="/recipes/generate"])').first().click();
      await page.waitForURL(/\/recipes\/(?!new|generate)[^/]+$/);
    },
  },
  { name: "new recipe", path: "/recipes/new" },
  { name: "generate a recipe", path: "/recipes/generate" },
  { name: "shopping", path: "/shopping" },
  { name: "chores", path: "/chores" },
  { name: "manage chores", path: "/chores/manage" },
  { name: "add chore", path: "/chores/manage", open: openDialog("Add chore") },
  { name: "add a chore pack", path: "/chores/manage", open: async (page) => {
    await openDialog("Add a pack")(page);
    await page.getByRole("button", { name: /items in Outdoor/ }).click();
  } },
  { name: "rewards", path: "/rewards" },
  { name: "record payout", path: "/rewards", open: openDialog("Record payout") },
  { name: "manage rewards", path: "/rewards/manage" },
  { name: "calendar, day", path: "/calendar?view=day" },
  { name: "calendar, week", path: "/calendar?view=week" },
  { name: "calendar, month", path: "/calendar?view=month" },
  { name: "calendar, agenda", path: "/calendar?view=agenda" },
  { name: "add event", path: "/calendar?view=week", open: openDialog(/^Add event on/) },
  { name: "edit event", path: "/calendar?view=agenda", open: openDialog(/Event ·/) },
  { name: "digitize an event", path: "/calendar?view=week", open: openFromMenu("More calendar actions", "Digitize a flyer/email") },
  { name: "lists", path: "/lists" },
  { name: "new list", path: "/lists", open: openDialog("New list") },
  { name: "polls", path: "/polls" },
  { name: "new poll", path: "/polls", open: openDialog("New poll") },
  { name: "family", path: "/family" },
  { name: "photos", path: "/family/photos" },
  { name: "add family member", path: "/family", open: openDialog("Add family member") },
  { name: "profile", path: "/profile" },
  { name: "settings", path: "/settings", kiosk: false },
  { name: "users", path: "/users", kiosk: false },
];
