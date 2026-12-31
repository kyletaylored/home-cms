import { STYLEGUIDE_GROUPS, expect, test } from "./fixtures";

// Only text, or nothing a design change would show.
const SKIP = ["component-index", "changelog"];

for (const { id, title } of STYLEGUIDE_GROUPS.flatMap((group) => [...group.items])) {
  if (SKIP.includes(id)) continue;
  for (const theme of ["light", "dark"] as const) {
    for (const width of [375, 1280]) {
      test(`${title}, ${theme}, ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        // Some specimens show today.
        await page.clock.setFixedTime(new Date("2026-12-16T10:00:00"));
        await page.goto(`design/preview/?section=${id}&theme=${theme}`);
        await expect(page.locator(`#${id}-title`)).toBeVisible();
        await page.locator("img").evaluateAll((images: HTMLImageElement[]) =>
          Promise.all(
            images.map((img) => {
              img.loading = "eager";
              return img.decode().catch(() => undefined); // One specimen shows a broken picture on purpose.
            }),
          ),
        );
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`${id}-${theme}-${width}.png`, { fullPage: true, maxDiffPixels: 20 });
      });
    }
  }
}
