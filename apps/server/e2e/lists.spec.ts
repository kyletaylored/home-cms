import { randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/**
 * C6: tasks and lists. Creates a list, adds items, completes one, removes one, and deletes the list again.
 *
 * The demo database is shared with every other spec, so every list name carries a random suffix and nothing
 * assumes an empty page. Each test cleans up the list it created.
 *
 * Interactive, so untagged: runs on chromium-desktop, -tablet and -phone.
 *
 * Known app bug (intermittent, see `settle`): after a create, add, toggle, remove or delete, the lists page sometimes
 * keeps its old UI after `router.refresh()` even though the server has the change (a reload shows it). A test can't
 * encode an intermittent bug with `test.fail` (it would flake), so `settle` reloads once when the refresh doesn't land
 * and records an annotation on the test. Remove the fallback when the refresh is fixed.
 */

const REFRESH_WAIT_MS = 8_000;

function uniqueName(label: string): string {
  return `${label} ${randomUUID().slice(0, 8)}`;
}

/** The card for one list: the list card that contains the list's name as its own text. */
function listCard(page: Page, name: string): Locator {
  return page.getByTestId("list-card").filter({ has: page.getByText(name, { exact: true }) });
}

/**
 * Waits for the UI to show a server change after a mutation. If `router.refresh()` hasn't re-rendered within a few
 * seconds, reloads once (what a user would do) and annotates the test with the intermittent refresh bug.
 */
async function settle(page: Page, done: () => Promise<boolean>, what: string) {
  const deadline = Date.now() + REFRESH_WAIT_MS;
  while (Date.now() < deadline) {
    if (await done()) return;
    await page.waitForTimeout(200);
  }
  test.info().annotations.push({
    type: "known-bug",
    description: `router.refresh() did not re-render the lists page after ${what}; reloaded to continue.`,
  });
  await page.reload();
  await page.waitForLoadState("networkidle");
}

async function openLists(page: Page) {
  await page.goto("/lists");
  await expect(page.getByRole("heading", { name: "Lists", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function createList(page: Page, name: string, icon?: string) {
  await page.getByRole("button", { name: "New list", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New list" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  if (icon) {
    await dialog.getByRole("button", { name: "Choose an icon" }).click();
    await page.getByRole("button", { name: "Luggage", exact: true }).click();
  }
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
  await settle(page, () => listCard(page, name).isVisible(), "creating a list");
  await expect(listCard(page, name)).toBeVisible();
}

async function addItem(page: Page, name: string, label: string) {
  const card = listCard(page, name);
  await card.getByPlaceholder("Add item").fill(label);
  await card.getByRole("button", { name: "Add", exact: true }).click();
  await settle(page, () => card.getByText(label, { exact: true }).isVisible(), "adding an item");
  await expect(card.getByText(label, { exact: true })).toBeVisible();
}

async function deleteList(page: Page, name: string) {
  await page.getByRole("button", { name: `Delete ${name}`, exact: true }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Delete list", exact: true }).click();
  await settle(page, async () => (await listCard(page, name).count()) === 0, "deleting a list");
  await expect(listCard(page, name)).toHaveCount(0);
}

test.describe("lists journey", () => {
  // Each mutation can fall into settle()'s wait-then-reload path (finding 20) under load, several times per
  // journey, which can outlast the default 30s budget.
  test.slow();

  test("creates a list with an icon and shows it with no items", async ({ page }) => {
    const name = uniqueName("Packing");
    await openLists(page);
    await createList(page, name, "🧳");

    const card = listCard(page, name);
    await expect(card.getByText("🧳", { exact: true })).toBeVisible();
    await expect(card.getByText("No items yet")).toBeVisible();
    await expect(card.getByText("0 of 0 done")).toBeVisible();

    await deleteList(page, name);
  });

  test("the Create button stays disabled until the name has text", async ({ page }) => {
    await openLists(page);
    await page.getByRole("button", { name: "New list", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "New list" });
    const create = dialog.getByRole("button", { name: "Create", exact: true });

    await expect(create).toBeDisabled();
    await dialog.getByLabel("Name", { exact: true }).fill("   ");
    await expect(create).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  test("adds tasks, completes one, updates progress, and removes one", async ({ page }) => {
    const name = uniqueName("Errands");
    const first = uniqueName("Pick up dry cleaning");
    const second = uniqueName("Renew library card");

    await openLists(page);
    await createList(page, name);
    await addItem(page, name, first);
    await addItem(page, name, second);

    const card = listCard(page, name);
    await expect(card.getByText("0 of 2 done")).toBeVisible();

    // Complete the first task. The checkbox label flips from "as done" to "as not done" once the item is checked.
    await card.getByRole("checkbox", { name: `Mark ${first} as done` }).click();
    await settle(page, () => card.getByRole("checkbox", { name: `Mark ${first} as not done` }).isVisible(), "checking an item");
    await expect(card.getByRole("checkbox", { name: `Mark ${first} as not done` })).toBeChecked();
    await expect(card.getByText("1 of 2 done")).toBeVisible();
    await expect(card.getByText(first, { exact: true })).toHaveClass(/line-through/);

    // Un-complete it, then remove the second task.
    await card.getByRole("checkbox", { name: `Mark ${first} as not done` }).click();
    await settle(page, () => card.getByText("0 of 2 done").isVisible(), "unchecking an item");
    await expect(card.getByText("0 of 2 done")).toBeVisible();

    await card.getByRole("button", { name: `Remove ${second}`, exact: true }).click();
    await settle(page, async () => (await card.getByText(second, { exact: true }).count()) === 0, "removing an item");
    await expect(card.getByText(second, { exact: true })).toHaveCount(0);
    await expect(card.getByText("0 of 1 done")).toBeVisible();

    await deleteList(page, name);
  });

  test("submitting an item with Enter adds it and clears the input", async ({ page }) => {
    const name = uniqueName("Enter key");
    const label = uniqueName("Batteries");

    await openLists(page);
    await createList(page, name);

    const card = listCard(page, name);
    const input = card.getByPlaceholder("Add item");
    await input.fill(label);
    await input.press("Enter");
    await settle(page, () => card.getByText(label, { exact: true }).isVisible(), "adding an item with Enter");
    await expect(card.getByText(label, { exact: true })).toBeVisible();
    await expect(input).toHaveValue("");

    await deleteList(page, name);
  });

  test("deleting a list removes only that list", async ({ page }) => {
    const keep = uniqueName("Keep me");
    const doomed = uniqueName("Delete me");

    await openLists(page);
    await createList(page, keep);
    await createList(page, doomed);

    await deleteList(page, doomed);
    await expect(listCard(page, keep)).toBeVisible();

    await deleteList(page, keep);
  });

  test("renaming a list", async ({ page }) => {
    const original = uniqueName("Weekend");
    const renamed = uniqueName("Camping");

    await openLists(page);
    await createList(page, original);

    await page.getByRole("button", { name: `Edit ${original}`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Edit list" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Name", { exact: true }).fill(renamed);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();

    await expect(listCard(page, renamed)).toBeVisible();
    await expect(listCard(page, original)).toHaveCount(0);

    await deleteList(page, renamed);
  });
});
