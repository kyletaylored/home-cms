import { describe, expect, it, vi, afterEach } from "vitest";
import {
  getCustomRumScriptConfig,
  getCustomRumStatus,
  validateCustomRumScriptIntegrity,
  validateCustomRumScriptUrl,
} from "./rum";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("validateCustomRumScriptUrl", () => {
  it("accepts valid https URLs", () => {
    expect(validateCustomRumScriptUrl("https://rum.example.com/agent.js")).toBe(
      "https://rum.example.com/agent.js",
    );
    expect(validateCustomRumScriptUrl("https://cdn.example.com:8443/rum.min.js?token=abc")).toBe(
      "https://cdn.example.com:8443/rum.min.js?token=abc",
    );
  });

  it("rejects http, javascript, data, relative, empty, malformed, whitespace, control chars, and credentials", () => {
    const invalid = [
      undefined,
      null,
      "",
      "   ",
      "http://rum.example.com/agent.js",
      "javascript:alert(1)",
      "data:text/javascript,alert(1)",
      "/relative/rum.js",
      "rum.example.com/agent.js",
      "not a url",
      "https://rum.example.com/agent.js ",
      " https://rum.example.com/agent.js",
      "https://rum.example.com/agent\n.js",
      "https://rum.example.com/agent\u0000.js",
      "https://user:pass@rum.example.com/agent.js",
    ];

    for (const value of invalid) {
      expect(validateCustomRumScriptUrl(value), String(value)).toBeNull();
    }
  });
});

describe("validateCustomRumScriptIntegrity", () => {
  it("accepts valid sha256, sha384, and sha512 SRI hashes", () => {
    expect(validateCustomRumScriptIntegrity("sha256-AbCd0123+/==")).toBe("sha256-AbCd0123+/==");
    expect(validateCustomRumScriptIntegrity("sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K")).toBe(
      "sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K",
    );
    expect(validateCustomRumScriptIntegrity("sha512-xyz123+/=")).toBe("sha512-xyz123+/=");
  });

  it("rejects malformed integrity values", () => {
    const invalid = [
      undefined,
      null,
      "",
      "md5-abc123==",
      "sha1-abc123==",
      "sha256-",
      "sha256-invalid space",
      "sha256-bad!char",
      "sha256-abc123 sha384-def456",
    ];

    for (const value of invalid) {
      expect(validateCustomRumScriptIntegrity(value), String(value)).toBeNull();
    }
  });
});

describe("getCustomRumScriptConfig and getCustomRumStatus", () => {
  it("returns null config and disabled status when unset", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getCustomRumScriptConfig({})).toBeNull();
    expect(getCustomRumStatus({})).toEqual({ configured: false, hostname: null });
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns validated config with optional integrity and safe hostname-only status", () => {
    const env = {
      CUSTOM_RUM_SCRIPT_URL: "https://cdn.example.com/rum.js?key=super_secret_query_token",
      CUSTOM_RUM_SCRIPT_INTEGRITY: "sha384-AbCd1234+/=",
    };

    expect(getCustomRumScriptConfig(env)).toEqual({
      url: "https://cdn.example.com/rum.js?key=super_secret_query_token",
      hostname: "cdn.example.com",
      integrity: "sha384-AbCd1234+/=",
    });

    const status = getCustomRumStatus(env);
    expect(status).toEqual({ configured: true, hostname: "cdn.example.com" });
    expect(JSON.stringify(status)).not.toContain("super_secret_query_token");
  });

  it("warns safely without echoing the raw URL when URL is invalid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const secretUrl = "http://insecure.example.com/rum.js?token=topsecret";

    expect(getCustomRumScriptConfig({ CUSTOM_RUM_SCRIPT_URL: secretUrl })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).not.toContain("topsecret");
    expect(warn.mock.calls[0][0]).not.toContain("insecure.example.com");
  });

  it("keeps a valid URL and warns safely when integrity hash is invalid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const config = getCustomRumScriptConfig({
      CUSTOM_RUM_SCRIPT_URL: "https://cdn.example.com/rum.js",
      CUSTOM_RUM_SCRIPT_INTEGRITY: "not-a-valid-hash",
    });

    expect(config).toEqual({
      url: "https://cdn.example.com/rum.js",
      hostname: "cdn.example.com",
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).not.toContain("not-a-valid-hash");
  });
});
