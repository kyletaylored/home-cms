import { randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { PHOTO_LIMIT, type IdleScreen, type Photo } from "@home-cms/shared";

const { db } = await import("@/lib/db/client");
const { calendarEvents, familyMembers, photos, SETTING_KEYS, users } = await import("@/lib/db/schema");
const { factoryResetDataOnly, factoryResetFull } = await import("@/lib/db/factory-reset");
const { getSetting, setSetting } = await import("@/lib/db/settings");
const { signAccessToken } = await import("@/lib/auth/jwt");
const { createPendingDevice, pairDevice } = await import("@/lib/auth/devices");
const { PHOTO_UPLOADS_DIR } = await import("@/lib/images/uploads");
const { getIdleScreen } = await import("./service");
const { GET, POST } = await import("@/app/api/photos/route");
const { PATCH, DELETE } = await import("@/app/api/photos/[id]/route");
const { GET: IMAGE } = await import("@/app/api/photos/[id]/image/route");
const { GET: IDLE } = await import("@/app/api/idle-screen/route");
const { PATCH: SETTINGS } = await import("@/app/api/settings/route");

const ROLES = { admin: "admin", manager: "family_manager", adult: "household_member", child: "child" } as const;
type Who = keyof typeof ROLES;
const members = {} as Record<Who, string>;
const tokens = {} as Record<Who, string>;
let screen: Record<string, string>;

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const as = (who: Who): Record<string, string> => ({ authorization: `Bearer ${tokens[who]}` });
const request = (method: string, path: string, headers: Record<string, string>, body?: BodyInit) =>
  new NextRequest(`http://localhost/api${path}`, { method, headers, body });
const props = (id: string) => ({ params: Promise.resolve({ id }) });
const answer = async <T>(res: Response) => ({ status: res.status, ...((await res.json()) as { data: T; error: { message: string } | null }) });

function upload(headers: Record<string, string>, { data = JPEG, takenAt }: { data?: Buffer; takenAt?: string } = {}) {
  const body = new FormData();
  body.set("image", new File([new Uint8Array(data)], "photo.jpg"));
  if (takenAt) body.set("takenAt", takenAt);
  return POST(request("POST", "/photos", headers, body));
}
const add = async (who: Who, options = {}) => (await answer<Photo>(await upload(as(who), options))).data;
const hide = async (id: string, who: Who, body: object = { hidden: true }) =>
  answer<Photo>(await PATCH(request("PATCH", `/photos/${id}`, as(who), JSON.stringify(body)), props(id)));
const remove = async (id: string, who: Who) => (await DELETE(request("DELETE", `/photos/${id}`, as(who)), props(id))).status;
const image = (id: string, headers: Record<string, string>) => IMAGE(request("GET", `/photos/${id}/image`, headers), props(id));
const files = () => (existsSync(PHOTO_UPLOADS_DIR) ? readdirSync(PHOTO_UPLOADS_DIR) : []);

beforeEach(async () => {
  await factoryResetFull();
  for (const who of Object.keys(ROLES) as Who[]) {
    const id = randomUUID();
    await db.insert(users).values({ id, name: who, username: who, passwordHash: "x", role: ROLES[who], createdAt: "2026-01-01" } as typeof users.$inferInsert);
    members[who] = randomUUID();
    await db.insert(familyMembers).values({ id: members[who], name: who, isKid: who === "child" ? 1 : 0, userId: id });
    tokens[who] = await signAccessToken(id);
  }
  screen = { cookie: `deviceToken=${pairDevice({ code: createPendingDevice({ name: "Kitchen", addedByMemberId: null }).code })!.deviceToken}` };
});

describe("adding a photo", () => {
  it("keeps the file and who added it", async () => {
    const photo = await add("adult", { takenAt: "2026-07-15T12:00:00+02:00" });
    expect(photo).toMatchObject({ takenAt: "2026-07-15T10:00:00.000Z", hidden: false, addedByMemberId: members.adult });
    expect(files()).toHaveLength(1);
    const res = await image(photo.id, as("adult"));
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toMatch(/^private/);
    expect(Buffer.from(await res.arrayBuffer())).toEqual(JPEG);
  });

  it("refuses anything that isn't a small enough picture", async () => {
    expect((await upload(as("adult"), { data: Buffer.from("<svg onload=alert(1)>") })).status).toBe(400);
    expect((await upload(as("adult"), { data: Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]) })).status).toBe(400);
    expect((await upload(as("adult"), { takenAt: "yesterday" })).status).toBe(400);
    expect((await POST(request("POST", "/photos", as("adult"), new FormData()))).status).toBe(400);
    expect(files()).toEqual([]);
  });

  it("isn't for children, screens or strangers", async () => {
    expect((await upload(as("child"))).status).toBe(403);
    expect((await upload(screen)).status).toBe(401);
    expect((await upload({})).status).toBe(401);
  });

  it("stops at the limit", async () => {
    const row = { fileName: "gone.jpg", createdAt: "2026-01-01T00:00:00.000Z" };
    await db.insert(photos).values(Array.from({ length: PHOTO_LIMIT }, () => ({ ...row, id: randomUUID() })));
    expect((await upload(as("adult"))).status).toBe(409);
    expect(files()).toEqual([]);
  });
});

describe("who sees a photo", () => {
  it("is anyone signed in and a paired screen, and nobody else", async () => {
    const { id } = await add("adult");
    for (const headers of [as("adult"), as("child"), screen]) expect((await image(id, headers)).status).toBe(200);
    expect((await image(id, {})).status).toBe(401);
    expect((await image(randomUUID(), as("adult"))).status).toBe(404);
    expect((await IDLE(request("GET", "/idle-screen", {}))).status).toBe(401);
  });

  it("leaves a hidden one to the grown-ups", async () => {
    const { id } = await add("adult");
    const shown = await add("adult");
    expect((await hide(id, "adult")).data.hidden).toBe(true);
    for (const headers of [as("child"), screen]) {
      expect((await image(id, headers)).status).toBe(404);
      const idle = await answer<IdleScreen>(await IDLE(request("GET", "/idle-screen", headers)));
      expect(idle.data.photoIds).toEqual([shown.id]);
    }
    expect((await image(id, as("adult"))).status).toBe(200);
    expect((await answer<Photo[]>(await GET(request("GET", "/photos", as("adult"))))).data).toHaveLength(2);
    expect((await GET(request("GET", "/photos", as("child")))).status).toBe(403);
    expect((await GET(request("GET", "/photos", screen))).status).toBe(401);
  });
});

describe("changing a photo", () => {
  it("is for whoever added it and for managers", async () => {
    const { id } = await add("manager");
    expect((await hide(id, "adult")).status).toBe(403);
    expect(await remove(id, "adult")).toBe(403);
    expect(await remove(id, "child")).toBe(403);
    expect(files()).toHaveLength(1);

    const own = await add("adult");
    expect((await hide(own.id, "manager")).status).toBe(200);
    expect((await hide(own.id, "adult", { hidden: false })).data.hidden).toBe(false);
    expect((await hide(own.id, "adult", { hidden: "yes" })).status).toBe(400);
    expect(await remove(own.id, "adult")).toBe(200);
    expect(await remove(own.id, "adult")).toBe(404);
    expect(files()).toHaveLength(1);
  });

  it("can be deleted when its file is already gone", async () => {
    const id = randomUUID();
    await db.insert(photos).values({ id, fileName: "gone.jpg", createdAt: "2026-01-01T00:00:00.000Z" });
    expect((await image(id, as("manager"))).status).toBe(404);
    expect(await remove(id, "manager")).toBe(200);
  });

  it("outlives the family member who added it, and then only managers can change it", async () => {
    const { id } = await add("adult");
    await db.delete(familyMembers).where(eq(familyMembers.id, members.adult));
    expect(await db.query.photos.findFirst()).toMatchObject({ id, addedByMemberId: null });
    expect((await hide(id, "adult")).status).toBe(403);
    expect((await hide(id, "manager")).status).toBe(200);
  });
});

it("a reset deletes the photos and their files", async () => {
  await add("adult");
  await factoryResetDataOnly();
  expect(await db.select().from(photos)).toEqual([]);
  expect(files()).toEqual([]);
});

describe("the next event", () => {
  const event = (title: string, startAt: string, extra: Partial<typeof calendarEvents.$inferInsert> = {}) =>
    db.insert(calendarEvents).values({ id: randomUUID(), title, startAt, endAt: startAt, ...extra });
  // 14:00 in the household's time zone.
  const next = async () => (await getIdleScreen(new Date("2026-07-15T19:00:00Z"))).nextEvent;

  beforeEach(() => setSetting(SETTING_KEYS.HOUSEHOLD_TIMEZONE, "America/Chicago"));

  it("is the first one still to start, in household time", async () => {
    await event("A week from now", "2026-07-22T16:00:00");
    expect(await next()).toBeNull();
    await event("Over", "2026-07-15T13:59:00");
    await event("Later", "2026-07-16T09:00:00");
    await event("Deleted", "2026-07-15T15:00:00", { deletedAt: "2026-07-15" });
    await event("Dinner", "2026-07-15T18:00:00", { sourceType: "meal_plan_entry", sourceId: "x" });
    await event("Too far off", "2026-07-22T09:00:00");
    expect(await next()).toEqual({ title: "Later", startAt: "2026-07-16T09:00:00", allDay: false });
  });

  it("puts what starts today before an all-day event", async () => {
    await event("Holiday", "2026-07-15", { allDay: 1 });
    expect(await next()).toEqual({ title: "Holiday", startAt: "2026-07-15", allDay: true });
    await event("Dentist", "2026-07-15T16:00:00");
    expect((await next())?.title).toBe("Dentist");
  });
});

it("only saves an idle screen setting that makes sense", async () => {
  const save = async (value: string) =>
    (await SETTINGS(request("PATCH", "/settings", as("admin"), JSON.stringify({ idle_screen: value })))).status;
  expect(await save("nonsense")).toBe(400);
  expect(await save('{"delayMinutes":5,"night":{"from":"22:00"}}')).toBe(400);
  expect(await getSetting(SETTING_KEYS.IDLE_SCREEN)).toBeFalsy();
  expect(await save('{"delayMinutes":10,"night":{"from":"22:00","to":"06:00"}}')).toBe(200);
});
