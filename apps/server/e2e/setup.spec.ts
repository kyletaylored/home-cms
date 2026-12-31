import { randomUUID } from "node:crypto";
import { test, expect } from "./fixtures";

/**
 * C1: the first-run setup wizard on an empty database. Runs only in the `setup` project, against its own server
 * (:3101) whose database is recreated on every start, because setup can only be completed once per database.
 */
test.describe.configure({ mode: "serial" });

const suffix = randomUUID().slice(0, 8);
const household = `E2E Household ${suffix}`;
const adminName = `E2E Admin ${suffix}`;
const username = `admin_${suffix}`;
// A throwaway password for a throwaway database; never a real credential.
const password = `e2e-${randomUUID()}`;

test("a fresh install redirects to the setup wizard", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup$/);
  await expect(page.getByRole("heading", { name: /Welcome to Home CMS/ })).toBeVisible();
});

test("the wizard creates the household and the admin, who can then sign in", async ({ page }) => {
  await page.goto("/setup");
  await page.waitForLoadState("networkidle");

  await expect(page.getByText("Step 1 of 4")).toBeVisible();
  const next = page.getByRole("button", { name: "Next" });
  await expect(next).toBeDisabled();
  await page.getByLabel("What should we call your household?").fill(household);
  await next.click();

  await expect(page.getByText("Step 2 of 4")).toBeVisible();
  await page.getByLabel("Your name").fill(adminName);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill("short");
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled(); // under 8 characters
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByText("Step 3 of 4")).toBeVisible();
  await page.getByLabel("Name of person 1").fill("Robin");
  await page.getByRole("button", { name: "Add another person" }).click();
  await page.getByLabel("Name of person 2").fill("Alex");
  await page.getByRole("checkbox", { name: "Alex is a child" }).check();
  await page.locator("li", { hasText: "Child" }).nth(1).getByRole("button", { name: "Dairy", exact: true }).click();
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByText("Step 4 of 4")).toBeVisible();
  await expect(page.getByText(household)).toBeVisible();
  // Starter packs: the recommended ones are ticked. Add pet care, and leave out one item of the daily basics.
  await expect(page.getByRole("checkbox", { name: /^Daily basics/ })).toBeChecked();
  await page.getByRole("checkbox", { name: /^Pet care/ }).check();
  await page.getByRole("button", { name: /items in Daily basics/ }).click();
  await page.getByRole("checkbox", { name: "Get dressed" }).uncheck();
  await expect(page.getByRole("checkbox", { name: /^Kid favourites/ })).toBeChecked();
  await page.getByRole("checkbox", { name: /^Quick weeknights/ }).uncheck();
  await page.getByRole("button", { name: "Finish setup" }).click();

  // Signed in straight away, with what's left to do on Home.
  await expect(page).toHaveURL(/\/dashboard$/);
  const checklist = page.getByRole("region", { name: "Finish setting up" });
  await expect(checklist.getByText("2 of 4 done")).toBeVisible();
  await expect(checklist.getByRole("link", { name: /Add your family \(done\)/ })).toBeVisible();
  await expect(checklist.getByRole("link", { name: /Note foods people avoid \(done\)/ })).toBeVisible();
  const settings = (await (await page.request.get("/api/settings")).json()).data as Record<string, string>;
  expect(settings.household_timezone).toBe(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));

  // Setup is one-shot: the wizard is gone once an admin exists.
  await page.goto("/setup");
  await expect(page).not.toHaveURL(/\/setup$/);

  await page.context().clearCookies();
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Username or email").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // The admin is the household's first family member, and Alex's Dairy group avoidance was saved.
  await page.goto("/family");
  await expect(page.getByText(adminName).first()).toBeVisible();
  await expect(page.getByText("Alex", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Dairy", { exact: true }).first()).toBeVisible();

  // The packs picked during setup are there.
  await page.goto("/chores/manage");
  await expect(page.getByText("Make bed", { exact: true })).toBeVisible();
  await expect(page.getByText("Walk the dog", { exact: true })).toBeVisible();
  await expect(page.getByText("Get dressed", { exact: true })).toHaveCount(0);
  await page.goto("/lists");
  await expect(page.getByText("Weekly reset", { exact: true })).toBeVisible();

  await page.goto("/recipes");
  await expect(page.getByText("Pita Pizzas", { exact: true })).toBeVisible();
  await expect(page.getByText("Shrimp Tacos", { exact: true })).toHaveCount(0);

  // Hiding the checklist lasts.
  await page.goto("/dashboard");
  await checklist.getByRole("button", { name: "Hide this" }).click();
  await expect(checklist).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(checklist).toHaveCount(0);
});
