import { describe, expect, it } from "vitest";
import { ASSISTANT_PERMISSIONS } from "@home-cms/shared";
import { ACCESS_AREAS, describeAccess, describeWithheld, levelsOf, toAccess, toPermissions } from "./access";
import { claudeCodeCommand, claudeDesktopConfig, endpointUrl } from "./connect-steps";

describe("access levels", () => {
  it("cover every permission, and come back the same", () => {
    const everything = [...ASSISTANT_PERMISSIONS];
    expect(toPermissions(toAccess(everything))).toEqual(everything);
    expect(toPermissions(toAccess(["tasks:read"]))).toEqual(["tasks:read"]);
    const areas = new Set(everything.filter((p) => p !== "delete").map((p) => p.split(":")[0]));
    expect(ACCESS_AREAS.map(({ id }) => id).sort()).toEqual([...areas].sort());
  });

  it("offer changing only where it exists, and deleting only with changing", () => {
    expect(levelsOf("calendar")).toEqual(["none", "read"]);
    expect(levelsOf("lists")).toEqual(["none", "read", "write"]);
    expect(toPermissions({ ...toAccess(["lists:read"]), canDelete: true })).toEqual(["lists:read"]);
    expect(toPermissions({ ...toAccess(["lists:write"]), canDelete: true })).toEqual(["lists:read", "lists:write", "delete"]);
  });

  it("read as words", () => {
    expect(describeAccess(["calendar:read", "lists:read", "lists:write", "tasks:read", "tasks:write", "delete"])).toBe(
      "Can change and delete: shopping and lists, tasks. Can see: calendar",
    );
    expect(describeAccess(["chores:read", "chores:write", "tasks:read", "tasks:write", "delete"])).toBe(
      "Can change and delete: tasks. Can change: chores",
    );
    expect(toPermissions({ ...toAccess(["chores:write"]), canDelete: true })).not.toContain("delete");
    expect(describeAccess([])).toBe("Can't do anything");
    expect(describeWithheld(["recipes:read", "recipes:write"], ["recipes:read"])).toBe("recipes");
    expect(describeWithheld(["recipes:read"], ["recipes:read"])).toBeNull();
  });
});

describe("connect steps", () => {
  const url = endpointUrl("http://192.168.1.50:4663");

  it("give Claude Code a line that PowerShell, cmd and bash read the same way", () => {
    const command = claudeCodeCommand(url, "hcms_abc-_1");
    expect(command).toContain('"http://192.168.1.50:4663/api/mcp" --header "Authorization: Bearer hcms_abc-_1"');
    expect(command).not.toMatch(/['$`\\\n%]/);
  });

  it("give Claude Desktop valid JSON, without a space in any argument", () => {
    const server = JSON.parse(claudeDesktopConfig(url, "hcms_abc")).mcpServers["home-cms"];
    expect(server.args.filter((arg: string) => arg.includes(" "))).toEqual([]);
    expect(server.args).toContain("--allow-http");
    expect(server.env).toEqual({ HOME_CMS_AUTH: "Bearer hcms_abc" });
    expect(claudeDesktopConfig("https://home.example/api/mcp", "x")).not.toContain("--allow-http");
  });
});
