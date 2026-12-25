import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// A valid 1x1 PNG, so the upload path runs end to end without a binary fixture in the repo.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

/** Deletes a recipe by id through the API, ignoring "already gone". Used as cleanup after the journey. */
async function deleteRecipe(page: Page, id: string | null) {
  if (!id) return;
  await page.request.delete(`/api/recipes/${id}`).catch(() => undefined);
}

test.describe("recipe journey", () => {
  test("create, upload and change a photo, rate, see avoidance flags, delete", async ({ page }) => {
    const uid = randomUUID().slice(0, 8);
    const name = `E2E Shrimp Tacos ${uid}`;
    const note = `e2e-note-${uid} crunchy`;
    let recipeId: string | null = null;

    try {
      // 1. Create. The new-recipe form has no image field: the photo is added afterwards on the detail page.
      await page.goto("/recipes/new");
      await page.waitForLoadState("networkidle");
      await page.getByLabel("Name").fill(name);
      await page.getByRole("button", { name: "Pick ingredients", exact: true }).click();
      const picker = page.getByRole("dialog");
      await expect(picker).toBeVisible();
      await picker.getByRole("searchbox", { name: "Search groups or ingredients" }).fill("shrimp");
      // "shrimp" is in the demo catalog and matches the seeded avoidance of Kid 2 (severity avoid).
      await picker.getByRole("button", { name: /^shrimp\b/ }).click();
      await picker.getByRole("button", { name: "Add 1 ingredient", exact: true }).click();
      await page.getByRole("button", { name: "Save recipe", exact: true }).click();
      await expect(page).toHaveURL(/\/recipes\/(?!new$)[^/]+$/);
      recipeId = new URL(page.url()).pathname.split("/").pop() ?? null;
      expect(recipeId, "recipe id from the redirect").toBeTruthy();
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();

      // 2. Avoidance flags: the shrimp ingredient must flag Kid 2's seeded "shrimp" avoidance.
      await expect(page.getByText("Kid 2: avoid shrimp", { exact: true })).toBeVisible();

      // 3. Upload a photo. The file input has no label, so it is located inside the open picker.
      await page.getByRole("button", { name: "Change photo" }).click();
      await page.locator('input[type="file"]').setInputFiles({
        name: "tiny.png",
        mimeType: "image/png",
        buffer: PNG_1X1,
      });
      const photo = page.getByRole("img", { name, exact: true });
      await expect(photo).toHaveAttribute("src", /^\/api\/uploads\/recipes\/.+\.png$/);
      const firstSrc = await photo.getAttribute("src");
      expect(firstSrc).toBeTruthy();

      // The uploaded file is served from /api/uploads as an image.
      const served = await page.request.get(firstSrc as string);
      expect(served.status(), `GET ${firstSrc}`).toBe(200);
      expect(served.headers()["content-type"], "content type of the uploaded image").toMatch(/^image\//);
      const decoded = await photo.evaluate((el) => {
        const img = el as HTMLImageElement;
        return img.complete && img.naturalWidth > 0;
      });
      expect(decoded, "uploaded image decodes in the browser").toBe(true);

      // 4. Edit recipe details (name) and replace the photo.
      const updatedName = `${name} Updated`;
      await page.getByRole("button", { name: "Edit recipe", exact: true }).click();
      const editDialog = page.getByRole("dialog", { name: "Edit recipe" });
      await expect(editDialog).toBeVisible();
      await editDialog.getByLabel("Name").fill(updatedName);
      await editDialog.getByRole("button", { name: "Save changes", exact: true }).click();
      await expect(editDialog).toBeHidden();
      await expect(page.getByRole("heading", { name: updatedName, exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Change photo" }).click();
      await page.locator('input[type="file"]').setInputFiles({
        name: "tiny-2.png",
        mimeType: "image/png",
        buffer: PNG_1X1,
      });
      const updatedPhoto = page.getByRole("img", { name: updatedName, exact: true });
      await expect(updatedPhoto).not.toHaveAttribute("src", firstSrc as string);
      await expect(updatedPhoto).toHaveAttribute("src", /^\/api\/uploads\/recipes\/.+\.png$/);

      // 5. Rate. The rating form lives at the bottom of the detail page.
      await page.getByLabel("Rated by").selectOption({ label: "Kid 2" });
      await page.getByLabel("Rating").selectOption("4");
      await page.getByPlaceholder("Notes (optional)").fill(note);
      await page.getByRole("button", { name: "Add rating", exact: true }).click();
      await expect(page.getByText(note)).toBeVisible();
      await expect(page.getByText(/Kid 2 on /)).toBeVisible();

      // 6. Delete through the UI confirmation dialog.
      await page.getByRole("button", { name: "Delete recipe", exact: true }).click();
      const deleteDialog = page.getByRole("alertdialog");
      await expect(deleteDialog).toBeVisible();
      await deleteDialog.getByRole("button", { name: "Delete recipe", exact: true }).click();
      await expect(page).toHaveURL(/\/recipes$/);

      const gone = await page.goto(`/recipes/${recipeId}`);
      await page.waitForLoadState("networkidle");
      // The deleted recipe's name must no longer render, whatever the status.
      await expect(page.getByRole("heading", { name: updatedName, exact: true })).toBeHidden();
      // App bug: the detail route has a loading.tsx, so the 200 is streamed before notFound() fires and a deleted
      // recipe answers HTTP 200 (soft 404). Expected 404; fails on every Chromium project until fixed.
      test.fail(true, "GET /recipes/[id] for a deleted recipe returns 200 (soft 404) because of loading.tsx streaming.");
      expect(gone?.status(), "deleted recipe detail page status").toBe(404);
      recipeId = null;
    } finally {
      await deleteRecipe(page, recipeId);
    }
  });
});
