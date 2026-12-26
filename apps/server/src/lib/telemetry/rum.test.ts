import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const URL_OK = "https://cdn.example.com/rum.js";
const SHA384 = `sha384-${"A".repeat(64)}`;

// Each test gets a fresh module, because a warning is logged once per server start.
let rum: typeof import("./rum");
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  vi.resetModules();
  rum = await import("./rum");
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("custom browser script", () => {
  it("is off when nothing is set", () => {
    for (const env of [{}, { CUSTOM_RUM_SCRIPT_URL: "" }, { CUSTOM_RUM_SCRIPT_INTEGRITY: SHA384 }]) {
      expect(rum.getCustomRumScript(env)).toBeNull();
      expect(rum.getCustomRumStatus(env)).toEqual({ state: "off" });
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it("loads an https address, with its hash when there is one", () => {
    expect(rum.getCustomRumScript({ CUSTOM_RUM_SCRIPT_URL: URL_OK })).toEqual({ url: URL_OK, hostname: "cdn.example.com" });
    for (const integrity of [`sha256-${"b".repeat(43)}=`, SHA384, `sha512-${"+".repeat(86)}==`]) {
      const env = { CUSTOM_RUM_SCRIPT_URL: URL_OK, CUSTOM_RUM_SCRIPT_INTEGRITY: integrity };
      expect(rum.getCustomRumScript(env)?.integrity).toBe(integrity);
    }
  });

  it("shows Settings the host name and nothing else of the address", () => {
    const status = rum.getCustomRumStatus({ CUSTOM_RUM_SCRIPT_URL: "https://cdn.example.com/site-123/rum.js?key=topsecret" });
    expect(status).toEqual({ state: "on", hostname: "cdn.example.com" });
  });

  it.each([
    "   ",
    "http://rum.example.com/agent.js",
    "javascript:alert(1)",
    "data:text/javascript,alert(1)",
    "/relative/rum.js",
    "rum.example.com/agent.js",
    "https://rum.example.com/agent.js ",
    "https://rum.example.com/agent\n.js",
    "https://rum.example.com/agent\u0000.js",
    "https://user:pass@rum.example.com/agent.js",
  ])("doesn't load %j", (url) => {
    expect(rum.getCustomRumScript({ CUSTOM_RUM_SCRIPT_URL: url })).toBeNull();
    expect(rum.getCustomRumStatus({ CUSTOM_RUM_SCRIPT_URL: url })).toEqual({
      state: "invalid",
      variable: "CUSTOM_RUM_SCRIPT_URL",
    });
  });

  it.each(["nonsense", `md5-${"A".repeat(24)}`, "sha256-", "sha384-tooshort", `${SHA384} ${SHA384}`])(
    "doesn't load the script unchecked when its hash is %j",
    (integrity) => {
      const env = { CUSTOM_RUM_SCRIPT_URL: URL_OK, CUSTOM_RUM_SCRIPT_INTEGRITY: integrity };
      expect(rum.getCustomRumScript(env)).toBeNull();
      expect(rum.getCustomRumStatus(env)).toEqual({ state: "invalid", variable: "CUSTOM_RUM_SCRIPT_INTEGRITY" });
    },
  );

  it("logs a wrong value once, not on every page load, and never the value itself", () => {
    const env = { CUSTOM_RUM_SCRIPT_URL: "http://insecure.example.com/rum.js?token=topsecret" };
    for (let i = 0; i < 5; i++) rum.getCustomRumScript(env);
    rum.getCustomRumStatus(env);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toMatch(/topsecret|insecure\.example/);
  });
});
