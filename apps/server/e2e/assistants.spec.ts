import { randomBytes, randomUUID } from "node:crypto";
import { test, expect } from "./fixtures";
import { callTool, postMcp } from "./assistants";

/** Connecting an AI assistant in Settings, using it, reading what it changed, and ending its access. */

const secretIn = (text: string | null) => /hcms_[\w-]+/.exec(text ?? "")![0];

test("an assistant is connected, changes a list, shows up in the log, and is disconnected", async ({ page, playwright, baseURL }, testInfo) => {
  const name = `Claude ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/settings");
  await page.waitForLoadState("networkidle"); // before that, React may still clear what is typed
  const section = page.locator("#assistants");
  await section.getByRole("button", { name: "Connect an assistant" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await dialog.getByLabel("Name").fill(name);
  await expect(dialog.getByRole("combobox", { name: "Points and money" })).toHaveText("No access");
  await expect(dialog.getByRole("switch", { name: "Allow deleting" })).not.toBeChecked();
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog).toHaveCount(0);

  const setup = section.getByTestId("assistant-setup");
  await expect(setup.getByLabel("Command", { exact: true })).toContainText(`claude mcp add --transport http --scope user home-cms "${baseURL}/api/mcp"`);
  // The secret can't be scrolled past, or replaced by connecting another one.
  await expect(setup.getByText(`Connect ${name}`)).toBeFocused();
  await expect(setup.getByText(`Connect ${name}`)).toBeInViewport();
  await expect(section.getByRole("button", { name: "Connect an assistant" })).toHaveCount(0);
  const secret = secretIn(await setup.getByLabel("Command", { exact: true }).textContent());
  await setup.getByRole("tab", { name: "Claude Desktop" }).click();
  await expect(setup.getByLabel("Configuration", { exact: true })).toContainText("mcp-remote");

  // No cookies: the secret alone has to be enough.
  const assistant = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  let listId: string | undefined;
  try {
    listId = (await callTool(assistant, secret, "create_list", { name: `${name} list` })).id;

    await page.reload();
    await expect(section.getByTestId("assistant-setup")).toHaveCount(0);
    expect(await page.content(), "the secret is shown once").not.toContain(secret);
    const row = section.getByRole("listitem").filter({ has: page.getByRole("button", { name: `Disconnect ${name}` }) });
    await expect(row).toContainText("Last used");
    await expect(section.getByTestId("assistant-activity")).toContainText(`Created the list "${name} list"`);

    // Change what it can do.
    await row.getByRole("button", { name: `Change ${name}` }).click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(row.getByRole("button", { name: `Change ${name}` })).toBeFocused();
    await row.getByRole("button", { name: `Change ${name}` }).click();
    await dialog.getByRole("combobox", { name: "Shopping and lists" }).click();
    await page.getByRole("option", { name: "No access" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(row).not.toContainText("shopping and lists");
    const tools = await (await postMcp(assistant, secret, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })).text();
    expect(tools).toContain("add_task");
    expect(tools).not.toContain("create_list");

    await row.getByRole("button", { name: `Disconnect ${name}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Disconnect" }).click();
    await expect(row).toHaveCount(0);
    expect((await postMcp(assistant, secret, { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })).status()).toBe(401);
  } finally {
    await assistant.dispose();
    if (listId) await page.request.delete(`/api/lists/${listId}`);
    // Still there when a step above failed.
    const left = (await (await page.request.get("/api/mcp-connections")).json()).data as { id: string; name: string }[];
    for (const connection of left.filter((other) => other.name === name)) {
      await page.request.delete(`/api/mcp-connections/${connection.id}`);
    }
  }
});

test("a family manager can connect assistants and set up screens, and sees no other settings", async ({ page, browser, baseURL }) => {
  const suffix = randomUUID().slice(0, 8);
  const login = { username: `manager-e2e-${suffix}`, password: randomBytes(18).toString("base64url") };
  const created = await page.request.post("/api/users", { data: { ...login, name: `Manager ${suffix}`, role: "family_manager" } });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()).data;
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, viewport: page.viewportSize() });
  try {
    const manager = await context.newPage();
    await manager.goto("/login");
    await manager.getByLabel("Username or email").fill(login.username);
    await manager.getByLabel("Password", { exact: true }).fill(login.password);
    await manager.getByRole("button", { name: "Sign in", exact: true }).click();
    await manager.waitForURL((url) => url.pathname !== "/login");
    await manager.goto("/settings");
    await manager.waitForLoadState("networkidle");
    await expect(manager.locator("#assistants")).toBeVisible();
    await expect(manager.locator("#screens").getByRole("button", { name: "Add screen" })).toBeVisible();
    await expect(manager.locator("#danger-zone, #users, #backups")).toHaveCount(0);
    await manager.locator("#assistants").getByRole("button", { name: "Connect an assistant" }).click();
    await expect(manager.getByRole("dialog").getByRole("switch", { name: "Allow deleting" })).toBeVisible();
  } finally {
    await context.close();
    const members = ((await (await page.request.get("/api/users")).json()).data as { id: string; familyMember: { id: string } | null }[]);
    const memberId = members.find((user) => user.id === id)?.familyMember?.id;
    if (memberId) await page.request.delete(`/api/family-members/${memberId}`);
    await page.request.delete(`/api/users/${id}`);
  }
});
