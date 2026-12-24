import { installJsonLogs } from "./json-logs";
import { buildResourceAttributes, isHealthCheck, isOtelEnabled } from "./config";

/** Describes this server to the backend. Each step wins over the one before it: build defaults, detectors, environment. */
export async function buildResource() {
  const { detectResources, envDetector, processDetector, resourceFromAttributes } = await import(
    "@opentelemetry/resources"
  );
  const { containerDetector } = await import("@opentelemetry/resource-detector-container");
  const { getResourceDetectors } = await import("@opentelemetry/auto-instrumentations-node");

  // No host detector on purpose: inside a container host.name is the container's id, and Datadog would list
  // every new container as another host. OTEL_NODE_RESOURCE_DETECTORS replaces these two.
  const detectors = process.env.OTEL_NODE_RESOURCE_DETECTORS
    ? getResourceDetectors()
    : [containerDetector, processDetector];

  // envDetector reads OTEL_RESOURCE_ATTRIBUTES and OTEL_SERVICE_NAME.
  return resourceFromAttributes(buildResourceAttributes()).merge(
    detectResources({ detectors: [...detectors, envDetector] }),
  );
}

// Optional OpenTelemetry export — off by default so self-hosters who don't
// want telemetry pay zero cost. When enabled, everything is configured
// through the standard OTEL_* env vars, so the same code path works whether
// the target is Datadog Agent, a local otel-collector, or any other
// OTLP-speaking backend — no vendor-specific SDKs or branching needed.
export async function startOtel(): Promise<void> {
  if (!isOtelEnabled()) return;

  const { NodeSDK } = await import("@opentelemetry/sdk-node");
  const { getNodeAutoInstrumentations } = await import(
    "@opentelemetry/auto-instrumentations-node"
  );
  const { OTLPTraceExporter } = await import("@opentelemetry/exporter-trace-otlp-http");
  const { OTLPMetricExporter } = await import("@opentelemetry/exporter-metrics-otlp-http");
  const { PeriodicExportingMetricReader } = await import("@opentelemetry/sdk-metrics");

  const resource = await buildResource();
  const sdk = new NodeSDK({
    resource,
    autoDetectResources: false, // buildResource already did
    traceExporter: new OTLPTraceExporter(),
    metricReaders: [new PeriodicExportingMetricReader({ exporter: new OTLPMetricExporter() })],
    // Logs only go to the container's output, as JSON lines (json-logs.ts). Without this the SDK would also set up its default log exporter.
    logRecordProcessors: [],
    instrumentations: [
      getNodeAutoInstrumentations({
        "@opentelemetry/instrumentation-http": {
          ignoreIncomingRequestHook: (request) => isHealthCheck(request.url),
        },
      }),
    ],
  });

  sdk.start();
  installJsonLogs(String(resource.attributes["service.name"]));
  console.log(
    `OpenTelemetry started (endpoint=${process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318"})`,
  );

  process.on("SIGTERM", () => {
    sdk.shutdown().catch(() => undefined);
  });
}
