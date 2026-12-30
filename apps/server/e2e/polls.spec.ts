import { randomUUID } from "node:crypto";
import type { Poll } from "@home-cms/shared";
import { test, expect } from "./fixtures";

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
