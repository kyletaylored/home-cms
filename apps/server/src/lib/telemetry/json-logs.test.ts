import { afterEach, describe, expect, it, vi } from "vitest";
import { trace } from "@opentelemetry/api";
import { formatLogLine, installJsonLogs } from "./json-logs";

const TRACE_ID = "0af7651916cd43dd8448eb211c80319c";
const SPAN_ID = "b7ad6b7169203331";

afterEach(() => vi.restoreAllMocks());

function line(...args: Parameters<typeof formatLogLine>) {
  const text = formatLogLine(...args);
  expect(text).not.toContain("\n");
  return JSON.parse(text);
}

function inSpan(traceId = TRACE_ID, spanId = SPAN_ID) {
  vi.spyOn(trace, "getActiveSpan").mockReturnValue(
    trace.wrapSpanContext({ traceId, spanId, traceFlags: 1 }),
  );
}

describe("formatLogLine", () => {
  it("writes the level, service, time and formatted message", () => {
    const entry = line("log", ["Seeded %d recipes", 15], "home-cms");
    expect(entry).toMatchObject({ level: "info", message: "Seeded 15 recipes", service: "home-cms" });
    expect(new Date(entry.timestamp).toISOString()).toBe(entry.timestamp);
  });

  it("adds the active trace and span ids", () => {
    inSpan();
    expect(line("warn", ["slow"], "home-cms")).toMatchObject({ level: "warn", trace_id: TRACE_ID, span_id: SPAN_ID });
  });

  it("leaves the ids out when there is no valid trace", () => {
    expect(line("log", ["startup"], "home-cms")).not.toHaveProperty("trace_id");
    inSpan("0".repeat(32), "0".repeat(16));
    expect(line("log", ["startup"], "home-cms")).not.toHaveProperty("trace_id");
  });

  it("keeps an error's stack and cause in one line", () => {
    const error = new TypeError("no such table", { cause: new Error("disk full") });
    const entry = line("error", ["Couldn't save:", error], "home-cms");
    expect(entry.message).toBe("Couldn't save: no such table");
    expect(entry.error).toMatchObject({ kind: "TypeError", message: "no such table" });
    expect(entry.error.stack).toContain("json-logs.test.ts");
    expect(entry.error.stack).toContain("disk full");
  });

  it("doesn't treat an error's own message as a format string", () => {
    const entry = line("error", [new Error("50%d of %s"), "context"], "home-cms");
    expect(entry.message).toBe("50%d of %s context");
  });

  it("keeps the details of a second error", () => {
    const entry = line("error", ["Failed:", new Error("one"), new TypeError("two")], "home-cms");
    expect(entry.error.message).toBe("one");
    expect(entry.message).toContain("TypeError: two");
    expect(entry.message).toContain("json-logs.test.ts");
  });

  it("never throws, whatever it is given", () => {
    const unreadable = new Error("x");
    Object.defineProperty(unreadable, "message", {
      get() {
        throw new Error("no");
      },
    });
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(line("error", ["Save failed:", unreadable], "home-cms")).toMatchObject({ level: "error", message: "Save failed:" });
    expect(line("error", ["Save failed:", proxy], "home-cms").message).toBe("Save failed:");
    expect(line("error", [Object.assign(new Error(), { message: BigInt(5) })], "home-cms").error.message).toBe("5");
  });

  it("removes terminal colours and copes with circular values", () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(line("log", ["\u001b[32m✓\u001b[39m Ready", loop], "home-cms").message).toMatch(/^✓ Ready .*Circular/);
  });
});

describe("installJsonLogs", () => {
  it("sends warnings and errors to stderr and the rest to stdout", () => {
    const original = { ...console };
    const out = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const err = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    try {
      installJsonLogs("kitchen");
      console.info("hello");
      console.log("log");
      console.debug("debug");
      console.error("oops");
      console.warn("careful");
    } finally {
      Object.assign(console, original);
    }
    expect(out).toHaveBeenCalledTimes(3);
    expect(err).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(out.mock.calls[0][0]))).toMatchObject({ message: "hello", service: "kitchen" });
    expect(JSON.parse(String(err.mock.calls[0][0]))).toMatchObject({ message: "oops", level: "error" });
  });
});
