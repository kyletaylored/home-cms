import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users, type Device, type User } from "@/lib/db/schema";
import { verifyAccessToken } from "./jwt";
import { authenticateDeviceToken, DEVICE_COOKIE_NAME } from "./devices";

export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get("accessToken")?.value;
  if (!token) return null;

  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const user = await db.query.users.findFirst({ where: eq(users.id, payload.userId) });
  return user ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export type SessionActor =
  | { kind: "user"; user: User }
  | { kind: "device"; device: Device };

/**
 * Resolves either a signed-in user or a paired, non-revoked kitchen screen
 * device from cookies. Only used by Server Components for approved everyday
 * screen routes and AppLayout.
 */
export async function getCurrentUserOrDevice(): Promise<SessionActor | null> {
  const user = await getCurrentUser();
  if (user) return { kind: "user", user };

  const deviceCookie = (await cookies()).get(DEVICE_COOKIE_NAME)?.value;
  if (!deviceCookie) return null;

  const device = await authenticateDeviceToken(deviceCookie);
  return device ? { kind: "device", device } : null;
}

export async function requireUserOrDevice(): Promise<SessionActor> {
  const actor = await getCurrentUserOrDevice();
  if (!actor) redirect("/login");
  return actor;
}
