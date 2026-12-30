import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { FullConfig } from "@playwright/test";
import { DEMO_USERNAME, DEMO_PASSWORD } from "../src/lib/db/demo-credentials";

export const STORAGE_STATE = "e2e/.auth/admin.json";

// Every page the specs visit, so the dev server has compiled them before any test runs.
const WARMUP_ROUTES = [
  "/login",
  "/dashboard",
  "/planner",
  "/recipes",
  "/recipes/new",
  "/recipes/generate",
  "/shopping",
  "/chores",
  "/chores/manage",
  "/rewards",
  "/rewards/manage",
  "/calendar",
  "/lists",
  "/polls",
  "/family/photos",
  "/family",
  "/profile",
  "/settings",
  "/users",
];

/**
 * Logs in once through the API and writes a storageState with the same cookies the login server action sets
 * (accessToken / refreshToken, httpOnly, lax, path /), so no spec depends on the login UI.
 */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL ?? "http://localhost:3100";
  const res = await fetch(`${baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: DEMO_USERNAME, password: DEMO_PASSWORD }),
  });
  if (!res.ok) throw new Error(`e2e login failed with HTTP ${res.status}`);
  const { data } = (await res.json()) as { data?: { accessToken?: string; refreshToken?: string } };
  if (!data?.accessToken || !data.refreshToken) throw new Error("e2e login response had no tokens");

  const { hostname } = new URL(baseURL);
  const cookie = (name: string, value: string, seconds: number) => ({
    name,
    value,
    domain: hostname,
    path: "/",
    expires: Math.floor(Date.now() / 1000) + seconds,
    httpOnly: true,
    secure: false,
    sameSite: "Lax" as const,
  });
  // Warm up the dev server: `next dev` compiles each route on first request and can force a full reload in
  // other open tabs while it does, which breaks journeys running in parallel. Compile everything up front.
  const cookieHeader = `accessToken=${data.accessToken}; refreshToken=${data.refreshToken}`;
  for (const path of WARMUP_ROUTES) {
    await fetch(`${baseURL}${path}`, { headers: { cookie: cookieHeader }, redirect: "manual" });
  }

  mkdirSync(dirname(STORAGE_STATE), { recursive: true });
  writeFileSync(
    STORAGE_STATE,
    JSON.stringify({
      cookies: [
        cookie("accessToken", data.accessToken, 60 * 60),
        cookie("refreshToken", data.refreshToken, 60 * 60 * 24 * 7),
      ],
      origins: [],
    }),
  );
}
