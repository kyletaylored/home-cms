import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

function req(url = "http://localhost/kiosk/exit", headers: Record<string, string> = {}) {
  return new NextRequest(url, { method: "GET", headers });
}

describe("GET /kiosk/exit", () => {
  it("redirects to /dashboard and deletes the kiosk_mode cookie", async () => {
    const res = await GET(req("http://localhost/kiosk/exit", { cookie: "kiosk_mode=1" }));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");

    const cookie = res.cookies.get("kiosk_mode");
    expect(cookie?.value).toBe("");
    // A deletion is a Set-Cookie with an expiry in the past (maxAge 0 or expires at the epoch).
    const expires = cookie?.expires;
    const expiredNow = cookie?.maxAge === 0 || (expires instanceof Date ? expires.getTime() === 0 : expires === 0);
    expect(expiredNow).toBe(true);
  });

  it("is harmless when no kiosk cookie is present", async () => {
    const res = await GET(req());
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");
  });

  it("needs no session, so an unauthenticated device can always leave kiosk mode", async () => {
    const res = await GET(req("http://localhost/kiosk/exit", { authorization: "Bearer bogus" }));
    expect(res.status).toBe(307);
  });
});
