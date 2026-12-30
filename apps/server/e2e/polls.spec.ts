import { randomUUID } from "node:crypto";
import type { Poll } from "@home-cms/shared";
import { test, expect } from "./fixtures";

/** A recipe wins, and the parent puts it in the meal plan, and another choice on the calendar. */
test("a winning recipe goes in the meal plan", async ({ page }) => {
  const question = `Dinner on Friday? ${randomUUID().slice(0, 6)}`;
  await page.goto("/polls");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "New poll" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Question").fill(question);
  // The list lies over the form, which keeps its height.
  const form = page.locator("form").filter({ hasText: "Who can vote" }); // the open list hides the dialog from its role
  const height = async () => (await form.boundingBox())!.height;
  await page.waitForTimeout(300); // it opens with a short animation
  const before = await height();
  await dialog.getByRole("button", { name: "Add recipe" }).click();
  await expect(page.getByRole("listbox", { name: "Recipes" })).toBeVisible();
  expect(await height()).toBe(before);
  const list = page.getByRole("listbox", { name: "Recipes" });
  const recipe = (await list.getByRole("option").first().textContent())!;
  await page.getByLabel("Search recipes").fill(recipe);
  await expect(list.getByRole("option")).toHaveCount(1);
  await list.getByRole("option", { name: recipe, exact: true }).click();
  await expect(list).toHaveCount(0);
  await dialog.getByLabel("Choice 2").fill("Bowling");
  await dialog.getByRole("button", { name: "Start poll" }).click();

  const card = page.getByTestId("poll-card").filter({ hasText: question });
  await expect(card).toBeVisible();
  const poll = ((await (await page.request.get("/api/polls")).json()).data as Poll[]).find((p) => p.question === question)!;
  expect(poll.options[0]!.recipeId).not.toBeNull();
  // One vote each: a tie, so a person decides.
  for (const [i, option] of poll.options.entries()) {
    const data = { memberId: poll.voters[i]!.memberId, optionId: option.id };
    expect((await page.request.put(`/api/polls/${poll.id}/vote`, { data })).ok()).toBe(true);
  }
  await card.getByRole("button", { name: "End poll" }).click();

  const date = "2031-03-05"; // a Wednesday that no other test uses
  await card.getByRole("button", { name: `Plan it: ${recipe}` }).click();
  await dialog.getByLabel("Date").fill(date);
  await dialog.getByRole("button", { name: "Add to meal plan" }).click();
  await expect(page.getByText("Added to the meal plan", { exact: true }).first()).toBeVisible();
  const { data: plan } = await (await page.request.get("/api/meal-plans?week_start=2031-03-03")).json();
  const entry = plan.entries.find((e: { recipeId: string }) => e.recipeId === poll.options[0]!.recipeId);
  expect(entry).toMatchObject({ dayOfWeek: 2, mealSlot: "dinner", entryKind: "recipe" });
  for (const { id } of plan.entries) await page.request.delete(`/api/meal-plans/${plan.id}/entries/${id}`);

  await card.getByRole("button", { name: "Plan it: Bowling" }).click();
  await dialog.getByLabel("Date").fill(date);
  await dialog.getByLabel("Starts at").fill("14:00");
  const created = page.waitForResponse((res) => res.url().endsWith("/api/calendar-events") && res.request().method() === "POST");
  await dialog.getByRole("button", { name: "Add to calendar" }).click();
  const { data: event } = await (await created).json();
  expect(event).toMatchObject({ title: "Bowling", startAt: `${date}T14:00:00`, endAt: `${date}T15:00:00` });
  await page.request.delete(`/api/calendar-events/${event.id}`);
  await page.request.delete(`/api/polls/${poll.id}`);
});

/** A parent starts a poll, the family votes on a kitchen screen without a login, and the parent ends it. */
test("a family votes on the kitchen screen and sees the result", async ({ page, browser, baseURL }, testInfo) => {
  const question = `What's for dinner? ${randomUUID().slice(0, 6)}`;
  const screenName = `Polls ${testInfo.project.name} ${Date.now()}`;
  const members = (await (await page.request.get("/api/family-members")).json()).data as { id: string; name: string; isKid: number }[];
  const [first, second] = members.filter((member) => member.isKid);

  await page.goto("/polls");
  await page.waitForLoadState("networkidle"); // before that, React may still clear what is typed
  await page.getByRole("button", { name: "New poll" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Question").fill(question);
  await dialog.getByLabel("Choice 1").fill("Pizza");
  await dialog.getByLabel("Choice 2").fill("Tacos");
  await dialog.getByRole("button", { name: "Add choice" }).click();
  await dialog.getByLabel("Choice 3").fill("Soup");
  await dialog.getByRole("button", { name: "Start poll" }).click();
  const card = page.getByTestId("poll-card").filter({ hasText: question });
  await expect(card).toContainText(`0 of ${members.length} voted`);

  const { data: device } = await (await page.request.post("/api/devices", { data: { name: screenName } })).json();
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: page.viewportSize() });
  try {
    const tablet = await context.newPage();
    expect((await tablet.request.post("/api/devices/pair", { data: { code: device.code } })).ok()).toBe(true);
    await tablet.goto("/polls");
    await tablet.waitForLoadState("networkidle");
    await expect(tablet.getByRole("button", { name: "New poll" })).toHaveCount(0);
    const shared = tablet.getByTestId("poll-card").filter({ hasText: question });
    await expect(shared.getByRole("button", { name: "Pizza" })).toBeDisabled();
    for (const [member, choice] of [[first!, "Pizza"], [second!, "Tacos"], [second!, "Pizza"]] as const) {
      await shared.getByRole("group", { name: "Who is voting?" }).getByRole("button", { name: member.name }).click();
      await shared.getByRole("button", { name: choice }).click();
      await expect(tablet.getByText(`${member.name}'s vote is saved`, { exact: true }).first()).toBeVisible();
      await expect(shared.getByRole("button", { name: choice })).toBeDisabled(); // ready for the next person
    }
    await expect(shared).toContainText(`2 of ${members.length} voted`);
    await expect(shared).not.toContainText("Winner");
  } finally {
    await context.close();
    const { data } = await (await page.request.get("/api/devices")).json();
    for (const { id, name } of data as { id: string; name: string }[]) {
      if (name === screenName) await page.request.delete(`/api/devices/${id}`);
    }
  }

  // With a login in kiosk mode the tablet is shared too: nobody is picked, so nobody votes as the parent by accident.
  await page.goto("/kiosk");
  await page.goto("/polls");
  await expect(card.getByRole("button", { name: "Soup" })).toBeDisabled();
  await page.goto("/kiosk/exit");
  await page.goto("/polls");
  await page.waitForLoadState("networkidle");

  await card.getByRole("button", { name: "Soup" }).click();
  await expect(card.getByRole("button", { name: "Soup" })).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("button", { name: "End poll" }).click();
  await expect(card.getByText("Pizza · Winner")).toBeVisible();
  await expect(card).toContainText("2 votes");
  const saved = ((await (await page.request.get("/api/polls")).json()).data as Poll[]).find((poll) => poll.question === question);
  expect(saved?.options.map((option) => option.votes)).toEqual([2, 0, 1]);

  await card.getByRole("button", { name: /^Delete / }).click();
  await page.getByRole("button", { name: "Delete poll" }).click();
  await expect(card).toHaveCount(0);
});
