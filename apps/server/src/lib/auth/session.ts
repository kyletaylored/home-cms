import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, type Device, type User } from "@/lib/db/schema";
import { verifyAccessToken } from "./jwt";
import { authenticateDeviceToken, DEVICE_COOKIE_NAME } from "./devices";
import { isChild } from "./rbac";

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get("accessToken")?.value;
  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const user = await db.query.users.findFirst({ where: eq(users.id, payload.userId) });
  return user ?? null;
}

/**
 * For every page a grown-up has to be signed in for. A paired kitchen screen or a child goes back to Home instead:
 * pages only open for them if they use requireUserOrDevice.
 */
export async function requireUser(): Promise<User> {
  const actor = await getCurrentUserOrDevice();
  if (!actor) redirect("/login");
  if (actor.kind === "device" || isChild(actor.user)) redirect("/dashboard");
  return actor.user;
}

export type SessionActor =
  | { kind: "user"; user: User }
  | { kind: "device"; device: Device };

/** The signed-in user or, if nobody is signed in, the paired kitchen screen this browser is. */
export async function getCurrentUserOrDevice(): Promise<SessionActor | null> {
  const user = await getCurrentUser();
  if (user) return { kind: "user", user };

  const deviceCookie = (await cookies()).get(DEVICE_COOKIE_NAME)?.value;
  if (!deviceCookie) return null;

  const device = await authenticateDeviceToken(deviceCookie);
  return device ? { kind: "device", device } : null;
}

/**
 * Opens a page on a paired kitchen screen and for a child's login too. Then show nothing there that isn't for everyone
 * in the kitchen.
 */
export async function requireUserOrDevice(): Promise<SessionActor> {
  const actor = await getCurrentUserOrDevice();
  if (!actor) redirect("/login");
  return actor;
}
