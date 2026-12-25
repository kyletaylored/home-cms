import { describe, it, expect, vi } from "vitest";
import { EventEmitter } from "node:events";
import type * as http from "node:http";
import type * as https from "node:https";
import {
  isBlockedIp,
  parseAndValidateUrl,
  resolveAndValidateHost,
  createPinnedLookup,
  safeFetchHtml,
  SafeFetchError,
  type LookupFn,
  type RequestFn,
} from "./safe-fetch";

interface MockResponseSpec {
  statusCode: number;
  headers?: Record<string, string>;
  chunks?: (string | Buffer)[];
  hang?: boolean;
}

function createMockRequestFn(
  specs: MockResponseSpec[],
  capturedOptions: (http.RequestOptions | https.RequestOptions)[] = [],
): RequestFn {
  let callIndex = 0;
  return (options, callback) => {
    capturedOptions.push(options);
    const spec = specs[Math.min(callIndex++, specs.length - 1)]!;
    const req = new EventEmitter() as http.ClientRequest & { destroyed: boolean };
    req.destroyed = false;
    req.destroy = vi.fn(() => {
      req.destroyed = true;
      return req;
    });
    req.end = vi.fn(() => {
      if (spec.hang) return req;
      queueMicrotask(() => {
        if (req.destroyed) return;
        const res = new EventEmitter() as http.IncomingMessage & { destroyed: boolean };
        res.statusCode = spec.statusCode;
        res.headers = spec.headers ?? {};
        res.destroyed = false;
        res.destroy = vi.fn(() => {
          res.destroyed = true;
          return res;
        });
        callback(res);
        if (res.destroyed) return;
        queueMicrotask(() => {
          for (const chunk of spec.chunks ?? []) {
            if (res.destroyed || req.destroyed) return;
            res.emit("data", Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          if (!res.destroyed && !req.destroyed) {
            res.emit("end");
          }
        });
      });
      return req;
    });
    return req;
  };
}

const publicLookup: LookupFn = async () => [{ address: "93.184.216.34", family: 4 }];

describe("isBlockedIp", () => {
  it.each([
    "0.0.0.0",
    "0.1.2.3",
    "10.0.0.1",
    "10.255.255.255",
    "100.64.0.1",
    "100.127.255.254",
    "127.0.0.1",
    "127.0.0.2",
    "127.255.255.254",
    "169.254.169.254",
    "169.254.0.1",
    "172.16.0.1",
    "172.31.255.255",
    "192.0.0.1",
    "192.0.2.1",
    "192.88.99.1",
    "192.168.0.1",
    "192.168.1.100",
    "198.18.0.1",
    "198.19.255.255",
    "198.51.100.1",
    "203.0.113.1",
    "224.0.0.1",
    "239.255.255.250",
    "240.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "::127.0.0.1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:169.254.169.254",
    "::ffff:192.168.1.1",
    "::ffff:100.64.0.1",
    "::ffff:7f00:1",
    "::ffff:0:127.0.0.1",
    "64:ff9b::127.0.0.1",
    "64:ff9b:1::1",
    "100::1",
    "2001::1",
    "2001:2::1",
    "2001:10::1",
    "2001:20::1",
    "2001:30::1",
    "2001:db8::1",
    "2002:7f00:0001::",
    "fc00::1",
    "fd12:3456:789a::1",
    "fe80::1",
    "fec0::1",
    "ff02::1",
    "[::1]",
    "fe80::1%eth0",
    "not-an-ip",
    "",
  ])("blocks %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each([
    "1.1.1.1",
    "8.8.8.8",
    "93.184.216.34",
    "100.63.255.255",
    "100.128.0.1",
    "172.15.255.255",
    "172.32.0.1",
    "192.167.255.255",
    "192.169.0.1",
    "2001:4860:4860::8888",
    "2606:2800:220:1:248:1893:25c8:1946",
    "::ffff:93.184.216.34",
  ])("allows public IP %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(false);
  });
});

describe("parseAndValidateUrl", () => {
  it("allows standard http and https URLs on default or 80/443 ports", () => {
    expect(parseAndValidateUrl("https://example.com/recipe").hostname).toBe("example.com");
    expect(parseAndValidateUrl("http://example.com:80/recipe?a=1").hostname).toBe("example.com");
    expect(parseAndValidateUrl("https://example.com:443/recipe").hostname).toBe("example.com");
  });

  it.each([
    ["empty string", "", "INVALID_URL"],
    ["not a url", "hello world", "INVALID_URL"],
    ["over max length", `https://example.com/${"a".repeat(2050)}`, "INVALID_URL"],
    ["file scheme", "file:///etc/passwd", "BLOCKED_URL"],
    ["ftp scheme", "ftp://example.com/recipe", "BLOCKED_URL"],
    ["data scheme", "data:text/html,<h1>Hi</h1>", "BLOCKED_URL"],
    ["javascript scheme", "javascript:alert(1)", "BLOCKED_URL"],
    ["embedded username and password", "https://user:pass@example.com/recipe", "BLOCKED_URL"],
    ["embedded username only", "https://user@example.com/recipe", "BLOCKED_URL"],
    ["port 0", "http://example.com:0/recipe", "BLOCKED_URL"],
    ["non-standard port 8080", "http://example.com:8080/recipe", "BLOCKED_URL"],
    ["non-standard port 8443", "https://example.com:8443/recipe", "BLOCKED_URL"],
    ["localhost", "http://localhost/recipe", "BLOCKED_URL"],
    ["localhost with trailing dot", "http://localhost./recipe", "BLOCKED_URL"],
    ["subdomain of localhost", "http://api.localhost/recipe", "BLOCKED_URL"],
    ["local domain", "http://printer.local/recipe", "BLOCKED_URL"],
    ["internal domain", "http://metadata.google.internal/computeMetadata/v1/", "BLOCKED_URL"],
    ["IPv4 loopback", "http://127.0.0.1/recipe", "BLOCKED_URL"],
    ["decimal IPv4 loopback", "http://2130706433/recipe", "BLOCKED_URL"],
    ["hex IPv4 loopback", "http://0x7f000001/recipe", "BLOCKED_URL"],
    ["octal IPv4 loopback", "http://0177.0.0.1/recipe", "BLOCKED_URL"],
    ["short IPv4 loopback", "http://127.1/recipe", "BLOCKED_URL"],
    ["bracketed IPv6 loopback", "http://[::1]/recipe", "BLOCKED_URL"],
    ["IPv4-mapped IPv6 loopback", "http://[::ffff:127.0.0.1]/recipe", "BLOCKED_URL"],
    ["metadata link-local", "http://169.254.169.254/latest/meta-data/", "BLOCKED_URL"],
  ])("rejects %s", (_label, rawUrl, expectedCode) => {
    try {
      parseAndValidateUrl(rawUrl);
      expect.unreachable(`Expected ${rawUrl} to throw`);
    } catch (err) {
      expect(err).toBeInstanceOf(SafeFetchError);
      expect((err as SafeFetchError).code).toBe(expectedCode);
    }
  });
});

describe("resolveAndValidateHost and createPinnedLookup", () => {
  it("blocks when any resolved DNS record is non-public", async () => {
    const poisonedLookup: LookupFn = async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "127.0.0.1", family: 4 },
    ];
    await expect(resolveAndValidateHost("evil.example", poisonedLookup)).rejects.toMatchObject({
      code: "BLOCKED_URL",
    });
  });

  it("wraps DNS errors in a static NETWORK_ERROR message", async () => {
    const failingLookup: LookupFn = async () => {
      throw new Error("ENOTFOUND secret-internal.corp");
    };
    try {
      await resolveAndValidateHost("secret-internal.corp", failingLookup);
      expect.unreachable("Expected NETWORK_ERROR");
    } catch (err) {
      expect(err).toBeInstanceOf(SafeFetchError);
      expect((err as SafeFetchError).code).toBe("NETWORK_ERROR");
      expect((err as SafeFetchError).message).not.toContain("secret-internal");
      expect((err as SafeFetchError).message).not.toContain("ENOTFOUND");
    }
  });

  it("pins the validated IP for both single and all-address lookup callbacks", () => {
    const lookup = createPinnedLookup({ address: "93.184.216.34", family: 4 });

    let singleResult: { err: unknown; address: string; family: number } | undefined;
    lookup("rebind.example", (_err, address, family) => {
      singleResult = { err: _err, address, family };
    });
    expect(singleResult).toEqual({ err: null, address: "93.184.216.34", family: 4 });

    let allResult: unknown;
    lookup("rebind.example", { all: true }, (_err, addresses) => {
      allResult = addresses;
    });
    expect(allResult).toEqual([{ address: "93.184.216.34", family: 4 }]);
  });
});

describe("safeFetchHtml", () => {
  it("pins resolved IP, preserves Host and TLS servername, and returns HTML", async () => {
    const captured: (http.RequestOptions | https.RequestOptions)[] = [];
    const lookup = vi.fn<LookupFn>(publicLookup);
    const httpsRequest = createMockRequestFn(
      [
        {
          statusCode: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
          chunks: ["<html><body>", "Hello recipe</body></html>"],
        },
      ],
      captured,
    );

    const result = await safeFetchHtml("https://recipes.example/pasta", {
      lookup,
      httpsRequest,
    });

    expect(result.html).toBe("<html><body>Hello recipe</body></html>");
    expect(result.finalUrl).toBe("https://recipes.example/pasta");
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(captured).toHaveLength(1);
    const opts = captured[0] as https.RequestOptions;
    expect(opts.headers).toMatchObject({ Host: "recipes.example", "Accept-Encoding": "identity" });
    expect(opts.servername).toBe("recipes.example");
    expect(opts.agent).toBe(false);

    // Verify pinned lookup returns the pre-validated IP regardless of hostname
    let pinnedIp = "";
    (opts.lookup as ReturnType<typeof createPinnedLookup>)("recipes.example", (_e, addr) => {
      pinnedIp = addr;
    });
    expect(pinnedIp).toBe("93.184.216.34");
  });

  it("blocks redirect to a private IP before making a second request", async () => {
    const captured: (http.RequestOptions | https.RequestOptions)[] = [];
    const lookup: LookupFn = async (host) => {
      if (host === "public.example") return [{ address: "93.184.216.34", family: 4 }];
      if (host === "internal.example") return [{ address: "10.0.0.5", family: 4 }];
      return [{ address: "93.184.216.34", family: 4 }];
    };
    const httpsRequest = createMockRequestFn(
      [{ statusCode: 302, headers: { location: "http://internal.example/admin" } }],
      captured,
    );
    const httpRequest = vi.fn(createMockRequestFn([{ statusCode: 200 }], []));

    await expect(
      safeFetchHtml("https://public.example/start", { lookup, httpsRequest, httpRequest }),
    ).rejects.toMatchObject({ code: "BLOCKED_URL" });
    expect(captured).toHaveLength(1);
    expect(httpRequest).not.toHaveBeenCalled();
  });

  it("blocks redirect to direct loopback literal", async () => {
    const httpsRequest = createMockRequestFn([
      { statusCode: 301, headers: { location: "http://127.0.0.1:3000/api/settings" } },
    ]);
    await expect(
      safeFetchHtml("https://public.example/start", { lookup: publicLookup, httpsRequest }),
    ).rejects.toMatchObject({ code: "BLOCKED_URL" });
  });

  it("follows valid relative redirects and reports finalUrl", async () => {
    const httpsRequest = createMockRequestFn([
      { statusCode: 302, headers: { location: "/final-recipe" } },
      {
        statusCode: 200,
        headers: { "content-type": "application/xhtml+xml" },
        chunks: ["<html>ok</html>"],
      },
    ]);

    const result = await safeFetchHtml("https://public.example/old", {
      lookup: publicLookup,
      httpsRequest,
    });
    expect(result.finalUrl).toBe("https://public.example/final-recipe");
    expect(result.html).toBe("<html>ok</html>");
  });

  it("enforces maxRedirects limit", async () => {
    const httpsRequest = createMockRequestFn([
      { statusCode: 302, headers: { location: "/loop" } },
    ]);
    await expect(
      safeFetchHtml("https://public.example/loop", {
        lookup: publicLookup,
        httpsRequest,
        maxRedirects: 2,
      }),
    ).rejects.toMatchObject({ code: "TOO_MANY_REDIRECTS" });
  });

  it("rejects non-HTML content types", async () => {
    const httpsRequest = createMockRequestFn([
      { statusCode: 200, headers: { "content-type": "application/pdf" }, chunks: ["%PDF"] },
    ]);
    await expect(
      safeFetchHtml("https://public.example/doc.pdf", { lookup: publicLookup, httpsRequest }),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_CONTENT_TYPE" });
  });

  it("rejects oversized content-length header immediately", async () => {
    const httpsRequest = createMockRequestFn([
      {
        statusCode: 200,
        headers: { "content-type": "text/html", "content-length": "9999999" },
        chunks: ["<html></html>"],
      },
    ]);
    await expect(
      safeFetchHtml("https://public.example/huge", {
        lookup: publicLookup,
        httpsRequest,
        maxBytes: 1024,
      }),
    ).rejects.toMatchObject({ code: "RESPONSE_TOO_LARGE" });
  });

  it("aborts streaming response when body bytes exceed maxBytes", async () => {
    const httpsRequest = createMockRequestFn([
      {
        statusCode: 200,
        headers: { "content-type": "text/html" },
        chunks: [Buffer.alloc(600, "a"), Buffer.alloc(600, "b")],
      },
    ]);
    await expect(
      safeFetchHtml("https://public.example/stream-big", {
        lookup: publicLookup,
        httpsRequest,
        maxBytes: 1000,
      }),
    ).rejects.toMatchObject({ code: "RESPONSE_TOO_LARGE" });
  });

  it("aborts with TIMEOUT when the response stalls", async () => {
    const httpsRequest = createMockRequestFn([{ statusCode: 200, hang: true }]);
    await expect(
      safeFetchHtml("https://public.example/slow", {
        lookup: publicLookup,
        httpsRequest,
        timeoutMs: 30,
      }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });

  it("aborts with TIMEOUT when DNS lookup stalls", async () => {
    const hangingLookup: LookupFn = () => new Promise(() => {});
    const httpsRequest = vi.fn(createMockRequestFn([{ statusCode: 200 }]));
    await expect(
      safeFetchHtml("https://public.example/slow-dns", {
        lookup: hangingLookup,
        httpsRequest,
        timeoutMs: 30,
      }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
    expect(httpsRequest).not.toHaveBeenCalled();
  });

  it("rejects non-identity content-encoding responses", async () => {
    const httpsRequest = createMockRequestFn([
      {
        statusCode: 200,
        headers: { "content-type": "text/html", "content-encoding": "gzip" },
        chunks: [Buffer.from([0x1f, 0x8b])],
      },
    ]);
    await expect(
      safeFetchHtml("https://public.example/gzip", { lookup: publicLookup, httpsRequest }),
    ).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
  });
});
