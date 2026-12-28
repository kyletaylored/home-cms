import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { McpConnection } from "@home-cms/shared";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { listAssistantCandidates } from "@/lib/mcp/candidates";

vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { AssistantSetup } from "./assistant-setup";
import { AssistantsSection } from "./assistants-section";

const connection: McpConnection = {
  id: "c1",
  name: "Claude on the laptop",
  memberId: "sam",
  memberName: "Sam",
  permissions: ["recipes:read", "recipes:write", "tasks:read"],
  effectivePermissions: ["recipes:read", "tasks:read"],
  createdByMemberId: "alex",
  createdByName: "Alex",
  lastUsedAt: "2026-12-27T15:05:00.000Z",
  createdAt: "2026-12-01T00:00:00.000Z",
};
const nothing = { items: [], total: 0, page: 1, limit: 10 };
const render = (props: Partial<React.ComponentProps<typeof AssistantsSection>>) =>
  renderToStaticMarkup(
    <AssistantsSection
      initialConnections={[]}
      initialActivity={nothing}
      candidates={[{ id: "sam", name: "Sam", allowed: ["tasks:read"] }]}
      timeZone="UTC"
      hour12
      {...props}
    />,
  );

describe("AssistantsSection", () => {
  it("starts with one thing to do", () => {
    const html = render({});
    expect(html).toContain("No assistants connected");
    expect(html).toContain("Connect an assistant");
    expect(html).not.toContain("What assistants changed");
  });

  it("shows what an assistant can really do, what is held back, and who uses it", () => {
    const html = render({ initialConnections: [connection] });
    expect(html).toContain("Can see: recipes, tasks");
    expect(html).toContain("Held back because of Sam&#x27;s role: recipes");
    expect(html).toContain("Last used Dec 27, 3:05 PM");
    expect(html).toContain("Added by Alex");
    expect(html).toContain("Change Claude on the laptop");
    expect(html).toContain("Disconnect Claude on the laptop");
  });

  it("lets a manager disconnect an admin's assistant, but not change it", () => {
    const html = render({ initialConnections: [connection], candidates: [] });
    expect(html).not.toContain("Change Claude on the laptop");
    expect(html).toContain("Disconnect Claude on the laptop");
  });

  it("keeps the log after the last assistant is gone", () => {
    const action = {
      id: "a1",
      connectionId: null,
      connectionName: "Old laptop",
      memberId: "sam",
      memberName: "Sam",
      tool: "add_task",
      summary: 'Added the task "Dentist"',
      createdAt: "2026-12-27T15:05:00.000Z",
    };
    const html = render({ initialActivity: { ...nothing, items: [action], total: 1 } });
    expect(html).toContain("Added the task &quot;Dentist&quot;");
    expect(html).toContain("Old laptop as Sam");
  });
});

describe("AssistantSetup", () => {
  const setup = (origin: string) =>
    renderToStaticMarkup(<AssistantSetup created={{ connection, secret: "hcms_s" }} origin={origin} onDone={() => {}} />);

  it("warns when the address only works on this computer", () => {
    expect(setup("http://localhost:4663")).toContain("only works on this computer");
    expect(setup("http://192.168.1.50:4663")).not.toContain("only works on this computer");
    expect(setup("http://192.168.1.50:4663")).toContain("http://192.168.1.50:4663/api/mcp");
  });
});

describe("listAssistantCandidates", () => {
  beforeEach(async () => {
    await db.delete(familyMembers);
    await db.delete(users);
  });

  it("offers people with a login and no more rights, yourself first, with what their role allows", async () => {
    const add = async (name: string, role: string) => {
      const id = randomUUID();
      await db.insert(users).values({ id, name, username: name, passwordHash: "x", role });
      await db.insert(familyMembers).values({ id: name, name, userId: id });
      return { id, role };
    };
    await add("Ann", "admin");
    await add("Bo", "household_member");
    const manager = await add("Max", "family_manager");
    await db.insert(familyMembers).values({ id: "Kid", name: "Kid", isKid: 1 });

    const candidates = await listAssistantCandidates(manager);
    expect(candidates.map(({ name }) => name)).toEqual(["Max", "Bo"]);
    expect(candidates[0]!.allowed).toContain("recipes:write");
    expect(candidates[1]!.allowed).not.toContain("recipes:write");
  });
});
