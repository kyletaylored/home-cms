import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieOptions, resolveCookieSecure } from "./cookie-secure";

const ENV_KEYS = ["COOKIE_SECURE", "NEXTAUTH_URL"] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const req = (url: string, headers: Record<string, string> = {}) => ({ url, headers: new Headers(headers) });

describe("resolveCookieSecure", () => {
  it("is false for an http request", () => {
    expect(resolveCookieSecure(req("http://truenas.local:3000/login"))).toBe(false);
  });

  it("is true for an https request", () => {
    expect(resolveCookieSecure(req("https://home.example.com/login"))).toBe(true);
  });

  it("trusts x-forwarded-proto https over an http URL", () => {
    expect(resolveCookieSecure(req("http://localhost:3000/", { "x-forwarded-proto": "https" }))).toBe(true);
  });

  it("uses the first value of a comma-separated x-forwarded-proto", () => {
    expect(resolveCookieSecure(req("http://localhost/", { "x-forwarded-proto": "https, http" }))).toBe(true);
    expect(resolveCookieSecure(req("https://localhost/", { "x-forwarded-proto": "http, https" }))).toBe(false);
  });

  it("COOKIE_SECURE overrides the request both ways", () => {
    process.env.COOKIE_SECURE = "true";
    expect(resolveCookieSecure(req("http://localhost/"))).toBe(true);
    process.env.COOKIE_SECURE = "1";
    expect(resolveCookieSecure(req("http://localhost/"))).toBe(true);
    process.env.COOKIE_SECURE = "false";
    expect(resolveCookieSecure(req("https://localhost/", { "x-forwarded-proto": "https" }))).toBe(false);
    process.env.COOKIE_SECURE = "0";
    expect(resolveCookieSecure(req("https://localhost/"))).toBe(false);
  });

  it("ignores an unrecognised COOKIE_SECURE value", () => {
    process.env.COOKIE_SECURE = "maybe";
    expect(resolveCookieSecure(req("https://localhost/"))).toBe(true);
  });

  it("falls back to NEXTAUTH_URL when there is no request info", () => {
    process.env.NEXTAUTH_URL = "https://home.example.com";
    expect(resolveCookieSecure()).toBe(true);
    process.env.NEXTAUTH_URL = "http://192.168.1.10:3000";
    expect(resolveCookieSecure()).toBe(false);
    expect(resolveCookieSecure({ headers: new Headers() })).toBe(false);
  });

  it("is false with no request info and no NEXTAUTH_URL", () => {
    expect(resolveCookieSecure()).toBe(false);
  });
});

describe("cookieOptions", () => {
  it("builds httpOnly lax cookies with the resolved secure flag", () => {
    expect(cookieOptions(60, req("https://home.example.com/"))).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60,
    });
    expect(cookieOptions(60, req("http://home.local/")).secure).toBe(false);
  });
});
