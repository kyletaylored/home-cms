import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SERVICE_NAME, isHealthCheck, isOtelEnabled } from "./config";

const OTEL_VARS = [
  "OTEL_ENABLED",
  "OTEL_SDK_DISABLED",
  "OTEL_SERVICE_NAME",
  "OTEL_RESOURCE_ATTRIBUTES",
  "OTEL_NODE_RESOURCE_DETECTORS",
  "GIT_SHA",
  "GIT_REPOSITORY_URL",
];

beforeEach(() => {
  for (const name of OTEL_VARS) vi.stubEnv(name, "");
  vi.stubEnv("APP_VERSION", "1.2.3");
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function resourceAttributes() {
  const { buildResource } = await import("./otel");
  const resource = await buildResource();
  await resource.waitForAsyncAttributes?.();
  return resource.attributes;
}

describe("isOtelEnabled", () => {
  it("is off by default and on with OTEL_ENABLED=1", () => {
    expect(isOtelEnabled()).toBe(false);
    vi.stubEnv("OTEL_ENABLED", "1");
    expect(isOtelEnabled()).toBe(true);
  });

  it("stays off when the standard OTEL_SDK_DISABLED is true", () => {
    vi.stubEnv("OTEL_ENABLED", "1");
    vi.stubEnv("OTEL_SDK_DISABLED", "true");
    expect(isOtelEnabled()).toBe(false);
  });
});

describe("buildResource", () => {
  it("defaults the service name and version", async () => {
    // docker-compose.yml passes unset variables as empty strings, as beforeEach does here.
    const attributes = await resourceAttributes();
    expect(attributes["service.name"]).toBe("home-cms");
    expect(attributes["service.version"]).toBe("1.2.3");
    expect(attributes).not.toHaveProperty("vcs.ref.head.revision");
    expect(attributes).not.toHaveProperty("vcs.repository.url.full");
  });

  it("reports the commit and repository when the build has them", async () => {
    vi.stubEnv("GIT_SHA", "abc123");
    vi.stubEnv("GIT_REPOSITORY_URL", "https://example.test/repo");
    const attributes = await resourceAttributes();
    expect(attributes["vcs.ref.head.revision"]).toBe("abc123");
    expect(attributes["vcs.repository.url.full"]).toBe("https://example.test/repo");
  });

  it("lets OTEL_RESOURCE_ATTRIBUTES override the defaults", async () => {
    vi.stubEnv("OTEL_RESOURCE_ATTRIBUTES", "service.name=mine,service.version=9.9.9,deployment.environment.name=homelab");
    const attributes = await resourceAttributes();
    expect(attributes["service.name"]).toBe("mine");
    expect(attributes["service.version"]).toBe("9.9.9");
    expect(attributes["deployment.environment.name"]).toBe("homelab");
  });

  it("lets OTEL_SERVICE_NAME win over OTEL_RESOURCE_ATTRIBUTES", async () => {
    vi.stubEnv("OTEL_RESOURCE_ATTRIBUTES", "service.name=mine");
    vi.stubEnv("OTEL_SERVICE_NAME", "kitchen");
    expect((await resourceAttributes())["service.name"]).toBe("kitchen");
  });

  it("lets OTEL_RESOURCE_ATTRIBUTES override what the detectors find", async () => {
    expect((await resourceAttributes())["process.runtime.name"]).toBe("nodejs");
    vi.stubEnv("OTEL_RESOURCE_ATTRIBUTES", "process.runtime.name=mine");
    expect((await resourceAttributes())["process.runtime.name"]).toBe("mine");
  });

  it("only reports host.name when OTEL_NODE_RESOURCE_DETECTORS asks for it", async () => {
    expect(await resourceAttributes()).not.toHaveProperty("host.name");
    vi.stubEnv("OTEL_NODE_RESOURCE_DETECTORS", "host");
    vi.stubEnv("OTEL_SERVICE_NAME", "kitchen");
    const attributes = await resourceAttributes();
    expect(attributes).toHaveProperty("host.name");
    expect(attributes["service.name"]).toBe("kitchen");
  });
});

describe("startOtel", () => {
  afterEach(() => {
    vi.doUnmock("@opentelemetry/sdk-node");
    vi.doUnmock("@opentelemetry/auto-instrumentations-node");
    vi.doUnmock("./json-logs");
    vi.restoreAllMocks();
  });

  async function start() {
    const NodeSDK = vi.fn(function () {
      return { start: vi.fn(), shutdown: vi.fn() };
    });
    const getNodeAutoInstrumentations = vi.fn((_config: Record<string, unknown>) => []);
    vi.doMock("@opentelemetry/sdk-node", () => ({ NodeSDK }));
    vi.doMock("@opentelemetry/auto-instrumentations-node", () => ({ getNodeAutoInstrumentations, getResourceDetectors: () => [] }));
    const installJsonLogs = vi.fn();
    vi.doMock("./json-logs", () => ({ installJsonLogs }));
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(process, "on").mockReturnValue(process);
    const { startOtel } = await import("./otel");
    await startOtel();
    return { NodeSDK, getNodeAutoInstrumentations, installJsonLogs };
  }

  it("does nothing when telemetry is off", async () => {
    const { NodeSDK, installJsonLogs } = await start();
    expect(NodeSDK).not.toHaveBeenCalled();
    expect(installJsonLogs).not.toHaveBeenCalled();
  });

  it("writes JSON logs under the same service name as the traces", async () => {
    vi.stubEnv("OTEL_ENABLED", "1");
    vi.stubEnv("OTEL_SERVICE_NAME", "kitchen");
    expect((await start()).installJsonLogs).toHaveBeenCalledWith("kitchen");
  });

  it("leaves out health checks and doesn't export logs", async () => {
    vi.stubEnv("OTEL_ENABLED", "1");
    const { NodeSDK, getNodeAutoInstrumentations } = await start();
    expect(NodeSDK).toHaveBeenCalledWith(expect.objectContaining({ logRecordProcessors: [], autoDetectResources: false }));
    const http = getNodeAutoInstrumentations.mock.calls[0][0]["@opentelemetry/instrumentation-http"] as {
      ignoreIncomingRequestHook: (request: { url: string }) => boolean;
    };
    expect(http.ignoreIncomingRequestHook({ url: "/api/health" })).toBe(true);
    expect(http.ignoreIncomingRequestHook({ url: "/planner" })).toBe(false);
  });
});

describe("isHealthCheck", () => {
  it("matches only the health endpoint", () => {
    expect(isHealthCheck("/api/health")).toBe(true);
    expect(isHealthCheck("/api/health?x=1")).toBe(true);
    expect(isHealthCheck("/api/healthy")).toBe(false);
    expect(isHealthCheck("/api/recipes")).toBe(false);
    expect(isHealthCheck(undefined)).toBe(false);
  });
});

it("the image label uses the same service name", () => {
  const dockerfile = readFileSync(new URL("../../../../../docker/Dockerfile", import.meta.url), "utf8");
  expect(dockerfile).toContain(`LABEL com.datadoghq.tags.service="${DEFAULT_SERVICE_NAME}"`);
});
