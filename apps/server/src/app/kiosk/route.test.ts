import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

function req(url = "http://localhost/kiosk", headers: Record<string, string> = {}) {
  return new NextRequest(url, { method: "GET", headers });
}

describe("GET /kiosk", () => {
  it("redirects to /dashboard and sets a long-lived kiosk_mode cookie", async () => {
    const res = await GET(req());
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dashboard");

    const cookie = res.cookies.get("kiosk_mode");
    expect(cookie?.value).toBe("1");
    expect(cookie?.maxAge).toBe(60 * 60 * 24 * 365);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.path).toBe("/");
  });

  it("does not set the Secure flag over plain http", async () => {
    const res = await GET(req("http://localhost/kiosk"));
    expect(res.cookies.get("kiosk_mode")?.secure).toBe(false);
  });

  it("sets the Secure flag when the reverse proxy reports https", async () => {
    const res = await GET(req("http://localhost/kiosk", { "x-forwarded-proto": "https" }));
    expect(res.cookies.get("kiosk_mode")?.secure).toBe(true);
  });

  it("needs no session: kiosk mode is turned on from a device with no login", async () => {
    // Public on purpose: the wall-mounted browser may never have signed in. No Authorization header or cookie here.
    const res = await GET(req());
    expect(res.status).toBe(307);
    expect(res.cookies.get("kiosk_mode")?.value).toBe("1");
  });
});
