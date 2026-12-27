import { randomUUID } from "node:crypto";
import type { Page, Response } from "@playwright/test";
import { test, expect } from "./fixtures";

/**
 * Sends a mutation through the UI and waits for its response. The page is then reloaded and settled before the
 * assertions run. Reason: after a successful mutation the in-page router.refresh() has been seen to leave the
 * list stale (the server state is right, the DOM is not) on some runs, so the spec checks the persisted state
 * rather than depending on that refresh. The stale-refresh behaviour itself is reported separately.
 */
async function mutateThenReload(page: Page, act: () => Promise<void>, method: string, path: string): Promise<Response> {
  const mutation = page.waitForResponse((res) => res.request().method() === method && res.url().includes(path));
  await act();
  const response = await mutation;
  await page.reload();
  await page.waitForLoadState("networkidle");
  return response;
}

/** Removes a family member by name through the API. Cleanup only, used when the journey fails part way. */
async function removeMemberByName(page: Page, name: string) {
  const list = await page.request.get("/api/family-members").catch(() => null);
  const json = (await list?.json().catch(() => null)) as { data?: Array<{ id: string; name: string }> } | null;
  const match = json?.data?.find((m) => m.name === name);
  if (match) await page.request.delete(`/api/family-members/${match.id}`).catch(() => undefined);
}

test.describe("family journey", () => {
  test("add a member with an icon, colour and avoidances, see the colour on the calendar, then remove them", async ({
    page,
  }) => {
    const uid = randomUUID().slice(0, 8);
    const name = `E2E Member ${uid}`;
    const avoidance = `olive-${uid}`;
    const keep = `tofu-${uid}`;
    const colourName = "Berry"; // the ColorPicker swatch for #b81d4e (MEMBER_COLOR_NAMES)
    const colourRgb = "rgb(184, 29, 78)";
    const icon = "🎨"; // a preset in the IconPicker
    const iconLabel = "Art";

    // The card is the nearest ancestor of the member's heading that holds its "Pick foods" button.
    const cardOf = (page: Page) =>
      page
        .getByRole("heading", { name, exact: true })
        .locator("xpath=ancestor::div[.//button[normalize-space()='Pick foods']][1]");

    try {
      await page.goto("/family");
      await page.waitForLoadState("networkidle");

      // 1. Add the member through the dialog: name, icon, colour.
      await page.getByRole("button", { name: "Add family member", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name", { exact: true }).fill(name);
      await dialog.getByRole("button", { name: "Choose an icon" }).click();
      await page.getByRole("button", { name: iconLabel, exact: true }).click();
      await dialog.getByRole("button", { name: colourName, exact: true }).click();
      const created = await mutateThenReload(
        page,
        () => dialog.getByRole("button", { name: "Save", exact: true }).click(),
        "POST",
        "/api/family-members",
      );
      expect(created.ok(), "POST /api/family-members").toBe(true);
      await expect(dialog).toBeHidden();

      const card = cardOf(page);
      await expect(card).toBeVisible();

      // 2. Avoidances: added through the shared FoodPicker dialog (exercises "Add food" + bulk save).
      await card.getByRole("button", { name: "Pick foods", exact: true }).click();
      const picker = page.getByRole("dialog");
      await expect(picker).toBeVisible();

      for (const food of [avoidance, keep]) {
        await picker.getByRole("button", { name: "Add food", exact: true }).click();
        await picker.getByPlaceholder("For example, ghee").fill(food);
        const createdFood = page.waitForResponse(
          (res) => res.request().method() === "POST" && res.url().includes("/api/catalog"),
        );
        await picker.getByRole("button", { name: "Save to list", exact: true }).click();
        expect((await createdFood).ok(), `POST /api/catalog for ${food}`).toBe(true);
        // The picker selects the new food only after it has read that answer.
        await expect(picker.getByRole("button", { name: food })).toHaveAttribute("aria-pressed", "true");
      }

      const savedAvoidances = await mutateThenReload(
        page,
        () => picker.getByRole("button", { name: "Save choices", exact: true }).click(),
        "POST",
        "/avoidances/bulk",
      );
      expect(savedAvoidances.ok(), "POST /avoidances/bulk").toBe(true);
      const avoidanceChip = cardOf(page).getByRole("listitem").filter({ hasText: avoidance });
      await expect(avoidanceChip).toBeVisible();
      await expect(avoidanceChip).toHaveClass(/text-destructive/);
      await expect(cardOf(page).getByRole("listitem").filter({ hasText: keep })).toBeVisible();

      // Remove one avoidance; the other stays.
      const removed = await mutateThenReload(
        page,
        () => cardOf(page).getByRole("button", { name: `Remove ${avoidance} avoidance for ${name}` }).click(),
        "DELETE",
        "/avoidances/",
      );
      expect(removed.ok(), "DELETE avoidance").toBe(true);
      await expect(cardOf(page).getByRole("listitem").filter({ hasText: avoidance })).toBeHidden();
      await expect(cardOf(page).getByRole("listitem").filter({ hasText: keep })).toBeVisible();

      // 3. The saved icon and colour come back in the edit dialog.
      await card.getByRole("button", { name: `Edit ${name}` }).click();
      await expect(dialog.getByRole("button", { name: colourName, exact: true })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(dialog.getByRole("button", { name: "Choose an icon" })).toContainText(icon);
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(dialog).toBeHidden();

      // 4. The member's colour carries onto calendar items: the calendar legend keys each member's colour.
      await page.goto("/calendar");
      await page.waitForLoadState("networkidle");
      const legend = page.getByText("Unassigned", { exact: true }).locator("xpath=..");
      const chip = legend.locator("span").filter({ hasText: name }).first();
      await expect(chip).toBeVisible();
      await expect(chip.locator("span").first()).toHaveCSS("background-color", colourRgb);

      // 5. Delete the member from the family page to clean up.
      await page.goto("/family");
      await page.waitForLoadState("networkidle");
      const deleted = await mutateThenReload(
        page,
        async () => {
          await cardOf(page).getByRole("button", { name: `Remove ${name}` }).click();
          await page.getByRole("alertdialog").getByRole("button", { name: "Remove member" }).click();
        },
        "DELETE",
        "/api/family-members/",
      );
      expect(deleted.ok(), "DELETE /api/family-members/[id]").toBe(true);
      await expect(page.getByRole("heading", { name, exact: true })).toBeHidden();
    } finally {
      await removeMemberByName(page, name);
    }
  });
});
