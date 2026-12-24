import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { test, expect } from "./fixtures";

/**
 * Chore and reward journey (C4): assign a chore, complete it, see the points land on the balance, then redeem a
 * reward with the kids-mode PIN.
 *
 * Shared database: every name carries a random suffix and every row this spec creates is deleted in `finally`.
 * Balances are read from a member created for this run, so nothing depends on what other specs left behind.
 *
 * There is no approval step in the app: a completion is recorded (201) the moment it is posted, so the journey
 * goes straight from "complete" to "points earned". The demo database has no kids-mode PIN and redemption is
 * PIN-gated, so each run sets one through the admin API. It is a constant on purpose: the three Chromium projects
 * run in parallel against the same database, and a per-run random PIN would race them.
 *
 * API calls use fetch with the admin cookies from global setup rather than the Playwright `request` fixture, whose
 * trace artifacts are deleted when another run shares test-results/.
 */

const id8 = () => randomUUID().slice(0, 8);
const KIDS_PIN = "2468";
const AUTH_STATE = "e2e/.auth/admin.json";

function adminCookie(): string {
  const state = JSON.parse(readFileSync(AUTH_STATE, "utf8")) as { cookies: Array<{ name: string; value: string }> };
  return state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

async function api<T>(
  baseURL: string | undefined,
  method: "GET" | "POST" | "DELETE",
  path: string,
  data?: unknown,
): Promise<T> {
  const res = await fetch(new URL(path, baseURL), {
    method,
    headers: { cookie: adminCookie(), ...(data === undefined ? {} : { "content-type": "application/json" }) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const json = (await res.json()) as { data: T; error: { message: string } | null };
  if (!res.ok) throw new Error(`${method} ${path} failed with HTTP ${res.status}: ${json.error?.message}`);
  return json.data;
}

/** Finds a row by name in a GET list endpoint. Used for cleanup, so a missing row is not an error. */
async function findIdByName(baseURL: string | undefined, path: string, name: string): Promise<string | null> {
  const rows = await api<Array<{ id: string; name: string }>>(baseURL, "GET", path);
  return rows.find((row) => row.name === name)?.id ?? null;
}

test.describe("chore and reward journey", () => {
  test("assigns a chore, completes it, sees the points, and redeems a reward", async ({ page, baseURL }) => {
    const tag = id8();
    const kidName = `Kid ${tag}`;
    const choreName = `Chore ${tag}`;
    const rewardName = `Reward ${tag}`;
    const pin = KIDS_PIN;

    try {
      await api(baseURL, "POST", "/api/family-members", { name: kidName, isKid: 1 });
      await api(baseURL, "POST", "/api/rewards", { name: rewardName, costType: "points", cost: 4 });
      await api(baseURL, "POST", "/api/settings/kids-pin", { pin });

      // 1. Create the chore and assign it to the kid on the manage page.
      await page.goto("/chores/manage");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Add chore", exact: true }).click();
      await page.getByLabel("Name", { exact: true }).fill(choreName);
      await page.getByLabel("Points", { exact: true }).fill("4");
      await page.getByRole("button", { name: "Create", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
      // Reload instead of relying on the in-app router.refresh(), which did not repaint the list reliably when the
      // three Chromium projects ran at once.
      await page.reload();
      await page.waitForLoadState("networkidle");

      // On the manage page the row, its Edit and its Delete button all contain the chore name; the row comes first.
      const choreRow = page.getByRole("button", { name: choreName }).first();
      await expect(choreRow).toBeVisible();
      await choreRow.click();
      await page.getByRole("button", { name: kidName, exact: true }).click();
      // Wait for the save itself: the kid's name is already on screen in the picker.
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/assignments") && r.request().method() === "POST"),
        page.getByRole("button", { name: "Add", exact: true }).click(),
      ]);
      await expect(page.getByText(kidName, { exact: true }).first()).toBeVisible();

      // 2. The chore is due for the kid on the board. Completing it marks it done.
      await page.goto("/chores");
      await page.waitForLoadState("networkidle");
      const card = page.getByRole("button", { name: choreName });
      await expect(card).toHaveAttribute("aria-pressed", "false");
      const [completion] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/complete") && r.request().method() === "POST"),
        card.click(),
      ]);
      expect(completion.status()).toBe(201);
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("button", { name: choreName })).toHaveAttribute("aria-pressed", "true");

      // 3. The 4 points show on the kid's balance card. Selecting the card also points the reward list at them.
      await page.goto("/rewards");
      await page.waitForLoadState("networkidle");
      const memberCard = page.getByRole("button", { name: new RegExp(kidName) });
      await memberCard.click();
      await expect(memberCard.getByText("4 pts", { exact: true })).toBeVisible();

      // 4. Redeem the reward: the card shows "Ready to redeem", the dialog takes the PIN, and the balance drops to 0.
      const rewardCard = page.getByTestId("reward-card").filter({ hasText: rewardName });
      await expect(rewardCard.getByText("Ready to redeem")).toBeVisible();
      await rewardCard.getByRole("button", { name: "Redeem", exact: true }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText(`Redeem ${rewardName} for ${kidName}`)).toBeVisible();
      for (const digit of pin) {
        await dialog.getByRole("button", { name: `Digit ${digit}`, exact: true }).click();
      }
      await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
      await expect(page.getByText("Redeemed", { exact: true })).toBeVisible();

      // Reload to read the balance the server now holds; a reload also clears the selected member, so pick again.
      await page.reload();
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: new RegExp(kidName) }).click();
      await expect(page.getByRole("button", { name: new RegExp(kidName) }).getByText("0 pts", { exact: true })).toBeVisible();
      // The balance is now below the cost, so the reward can no longer be redeemed.
      await expect(
        page.getByTestId("reward-card").filter({ hasText: rewardName }).getByRole("button", { name: "Redeem", exact: true }),
      ).toBeDisabled();
    } finally {
      const choreId = await findIdByName(baseURL, "/api/chores", choreName);
      if (choreId) await api(baseURL, "DELETE", `/api/chores/${choreId}`);
      const rewardId = await findIdByName(baseURL, "/api/rewards", rewardName);
      if (rewardId) await api(baseURL, "DELETE", `/api/rewards/${rewardId}`);
      const kidId = await findIdByName(baseURL, "/api/family-members", kidName);
      if (kidId) await api(baseURL, "DELETE", `/api/family-members/${kidId}`);
    }
  });

  test("the reward stays locked when the member has not earned enough points", async ({ page, baseURL }) => {
    const tag = id8();
    const kidName = `Kid ${tag}`;
    const rewardName = `Reward ${tag}`;

    try {
      await api(baseURL, "POST", "/api/family-members", { name: kidName, isKid: 1 });
      await api(baseURL, "POST", "/api/rewards", { name: rewardName, costType: "points", cost: 50 });

      await page.goto("/rewards");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: new RegExp(kidName) }).click();

      const rewardCard = page.getByTestId("reward-card").filter({ hasText: rewardName });
      await expect(rewardCard.getByText("50 more pts to go", { exact: true })).toBeVisible();
      await expect(rewardCard.getByRole("button", { name: "Redeem", exact: true })).toBeDisabled();
    } finally {
      const rewardId = await findIdByName(baseURL, "/api/rewards", rewardName);
      if (rewardId) await api(baseURL, "DELETE", `/api/rewards/${rewardId}`);
      const kidId = await findIdByName(baseURL, "/api/family-members", kidName);
      if (kidId) await api(baseURL, "DELETE", `/api/family-members/${kidId}`);
    }
  });

  test("undoes a chore completed by mistake from the toast and from Done today", async ({ page, baseURL }) => {
    const tag = id8();
    const kidName = `Kid ${tag}`;
    const choreName = `UndoChore ${tag}`;

    try {
      const member = await api<{ id: string }>(baseURL, "POST", "/api/family-members", {
        name: kidName,
        isKid: 1,
      });
      const chore = await api<{ id: string }>(baseURL, "POST", "/api/chores", {
        name: choreName,
        pointsValue: 6,
      });
      await api(baseURL, "POST", `/api/chores/${chore.id}/assignments`, {
        memberId: member.id,
        recurrence: "daily",
      });

      // 1. Complete the chore and undo immediately from the toast.
      await page.goto("/chores");
      await page.waitForLoadState("networkidle");
      const [firstComplete] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/complete") && r.request().method() === "POST"),
        page.getByRole("button", { name: choreName }).click(),
      ]);
      expect(firstComplete.status()).toBe(201);

      const undoToast = page
        .getByRole("region", { name: /Notifications/ })
        .getByRole("listitem")
        .filter({ hasText: choreName });
      const undoToastBtn = undoToast.getByRole("button", { name: "Undo", exact: true });
      await expect(undoToastBtn).toBeVisible();
      const [toastUndo] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/completions/") && r.request().method() === "DELETE"),
        undoToastBtn.click(),
      ]);
      expect(toastUndo.status()).toBe(200);

      const afterToastUndo = await api<{ points: number; currencyCents: number }>(
        baseURL,
        "GET",
        `/api/family-members/${member.id}/balance`,
      );
      expect(afterToastUndo.points).toBe(0);

      // 2. Complete again, reload, and undo from the Done today card.
      await page.reload();
      await page.waitForLoadState("networkidle");
      const card = page.getByRole("button", { name: choreName });
      await expect(card).toHaveAttribute("aria-pressed", "false");
      const [secondComplete] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/complete") && r.request().method() === "POST"),
        card.click(),
      ]);
      expect(secondComplete.status()).toBe(201);

      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("button", { name: choreName })).toHaveAttribute("aria-pressed", "true");

      const doneCardUndo = page
        .getByRole("button", { name: choreName })
        .locator("..")
        .getByRole("button", { name: "Undo", exact: true });
      const [cardUndo] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/completions/") && r.request().method() === "DELETE"),
        doneCardUndo.click(),
      ]);
      expect(cardUndo.status()).toBe(200);

      const afterCardUndo = await api<{ points: number; currencyCents: number }>(
        baseURL,
        "GET",
        `/api/family-members/${member.id}/balance`,
      );
      expect(afterCardUndo.points).toBe(0);

      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("button", { name: choreName })).toHaveAttribute("aria-pressed", "false");
    } finally {
      const choreId = await findIdByName(baseURL, "/api/chores", choreName);
      if (choreId) await api(baseURL, "DELETE", `/api/chores/${choreId}`);
      const kidId = await findIdByName(baseURL, "/api/family-members", kidName);
      if (kidId) await api(baseURL, "DELETE", `/api/family-members/${kidId}`);
    }
  });
});
