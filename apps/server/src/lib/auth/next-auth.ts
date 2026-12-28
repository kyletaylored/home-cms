import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { cookies, headers } from "next/headers";
import { cookieOptions } from "./cookie-secure";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { isChild } from "./rbac";
import { getGoogleOAuthCredentials } from "./google-oauth-settings";
import { verifyAccessToken, signAccessToken, generateRefreshToken, storeRefreshToken } from "./jwt";

async function getCurrentAppUserId(): Promise<string | null> {
  const token = (await cookies()).get("accessToken")?.value;
  if (!token) return null;
  const payload = await verifyAccessToken(token);
  return payload?.userId ?? null;
}

async function startAppSession(userId: string): Promise<void> {
  const accessToken = await signAccessToken(userId);
  const refreshToken = generateRefreshToken();
  await storeRefreshToken(refreshToken, userId);

  const cookieStore = await cookies();
  const source = { headers: await headers() };
  cookieStore.set("accessToken", accessToken, cookieOptions(60 * 15, source));
  cookieStore.set("refreshToken", refreshToken, cookieOptions(60 * 60 * 24 * 30, source));
}

// Two distinct Google OAuth flows share one Cloud OAuth client (same
// GOOGLE_CLIENT_ID/SECRET) but request different scopes and do different
// things on success:
//  - "google-login": a sign-in alternative to username/password. Only
//    succeeds for an email that already matches an existing app user (set
//    via the profile page) — it never self-registers a new household.
//  - "google-calendar": links a Google account for Calendar sync onto
//    whichever app user is currently signed in (read from the app's own
//    accessToken cookie, since NextAuth's session is separate from it).
// Built per-request (not a module-level constant) so a DB-stored credential
// override (Settings > Integrations) can take effect without a restart —
// see getGoogleOAuthCredentials().
export async function getAuthOptions(): Promise<NextAuthOptions> {
  const credentials = await getGoogleOAuthCredentials();
  const clientId = credentials?.clientId ?? "";
  const clientSecret = credentials?.clientSecret ?? "";

  return {
    pages: {
      // NextAuth redirects here (with an `error` query param) whenever a
      // signIn callback above returns false — e.g. a Google account with no
      // matching app user, or a Calendar link attempted while logged out.
      error: "/login",
    },
    providers: [
      GoogleProvider({
        id: "google-login",
        name: "Google",
        clientId,
        clientSecret,
        authorization: { params: { scope: "openid email profile" } },
      }),
      GoogleProvider({
        id: "google-calendar",
        name: "Google Calendar",
        clientId,
        clientSecret,
        authorization: {
          params: {
            access_type: "offline",
            prompt: "consent",
            scope: "openid email profile https://www.googleapis.com/auth/calendar",
          },
        },
      }),
    ],
    callbacks: {
      async signIn({ user, account }) {
        if (!account) return false;

        if (account.provider === "google-calendar") {
          const currentUserId = await getCurrentAppUserId();
          if (!currentUserId || !account.refresh_token) return false;
          const currentUser = await db.query.users.findFirst({ where: eq(users.id, currentUserId) });
          if (!currentUser || isChild(currentUser)) return false;
          await db
            .update(users)
            .set({ googleRefreshToken: account.refresh_token })
            .where(eq(users.id, currentUserId));
          return true;
        }

        if (account.provider === "google-login") {
          if (!user.email) return false;
          const existing = await db.query.users.findFirst({
            where: eq(users.email, user.email),
          });
          if (!existing) return false; // no self-registration via Google

          await startAppSession(existing.id);
          return true;
        }

        return false;
      },
    },
  };
}
