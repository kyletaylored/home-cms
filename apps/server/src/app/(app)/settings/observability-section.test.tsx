import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { ObservabilityStatusTable } from "./observability-status-table";
import { SettingsForm } from "./settings-form";

describe("ObservabilityStatusTable", () => {
  it("renders enabled states with green semantic badges and configured values", () => {
    const html = renderToStaticMarkup(
      <ObservabilityStatusTable
        otelStatus={{
          enabled: true,
          endpoint: "https://otel.example.com:4318",
          serviceName: "home-cms-prod",
        }}
        rumEnabled={true}
        rumSite="us5.datadoghq.com"
      />,
    );

    expect(html).toContain("OpenTelemetry (OTEL_ENABLED)");
    expect(html).toContain("OTLP endpoint");
    expect(html).toContain("Service name");
    expect(html).toContain("Datadog RUM");
    expect(html).toContain("RUM site");
    expect(html).toContain("Custom script (Browser RUM)");
    expect(html).toContain("true");
    expect(html).toContain("https://otel.example.com:4318");
    expect(html).toContain("home-cms-prod");
    expect(html).toContain("us5.datadoghq.com");
    expect(html).toContain("bg-primary-light");
    expect(html).toContain("text-primary-text");
    expect(html).toContain("container environment variables");
    expect(html).toContain("restart the container");
  });

  it("renders custom browser RUM script enabled with hostname only", () => {
    const html = renderToStaticMarkup(
      <ObservabilityStatusTable
        otelStatus={{ enabled: false, endpoint: null }}
        rumEnabled={false}
        rumSite=""
        customRumStatus={{ configured: true, hostname: "cdn.example.com" }}
      />,
    );

    expect(html).toContain("Custom script (Browser RUM)");
    expect(html).toContain("cdn.example.com");
    expect(html).toContain("bg-primary-light");
    expect(html).toContain("text-primary-text");
    expect(html).toContain("Disabled");
  });

  it("renders both Datadog RUM and custom browser RUM when both are enabled", () => {
    const html = renderToStaticMarkup(
      <ObservabilityStatusTable
        otelStatus={{ enabled: true, endpoint: null }}
        rumEnabled={true}
        rumSite="eu1.datadoghq.com"
        customRumStatus={{ configured: true, hostname: "rum.example.org" }}
      />,
    );

    expect(html).toContain("Datadog RUM");
    expect(html).toContain("eu1.datadoghq.com");
    expect(html).toContain("Custom script (Browser RUM)");
    expect(html).toContain("rum.example.org");
  });

  it("renders default OTLP endpoint and default RUM site when enabled without overrides", () => {
    const html = renderToStaticMarkup(
      <ObservabilityStatusTable
        otelStatus={{ enabled: true, endpoint: null }}
        rumEnabled={true}
        rumSite=""
      />,
    );

    expect(html).toContain("Default");
    expect(html).toContain("home-cms");
    expect(html).toContain("datadoghq.com");
  });

  it("renders disabled states with grey semantic badges and inactive placeholders", () => {
    const html = renderToStaticMarkup(
      <ObservabilityStatusTable
        otelStatus={{ enabled: false, endpoint: "https://ignored.example.com:4318" }}
        rumEnabled={false}
        rumSite="us5.datadoghq.com"
      />,
    );

    expect(html).toContain("Disabled");
    expect(html).toContain("Inactive");
    expect(html).toContain("false");
    expect(html).toContain("bg-secondary");
    expect(html).toContain("text-muted-foreground");
    expect(html).not.toContain("https://ignored.example.com:4318");
    expect(html).not.toContain("us5.datadoghq.com");
  });

  it("never leaks the Datadog RUM client token into the status table inside SettingsForm", () => {
    const secretToken = "pub_super_secret_client_token_12345";
    const html = renderToStaticMarkup(
      <SettingsForm
        initial={{
          rum_enabled: "1",
          rum_application_id: "app-id-123",
          rum_client_token: secretToken,
          rum_site: "datadoghq.com",
        }}
        googleOAuthSource="none"
        smtpConfigured={false}
        aiKeysConfigured={{ gemini: false, openai: false, anthropic: false }}
        initialNavOrientation="auto"
        otelStatus={{ enabled: true, endpoint: null, serviceName: "home-cms" }}
      />,
    );

    const tableMatch = html.match(/<table[\s\S]*?<\/table>/);
    expect(tableMatch).not.toBeNull();
    expect(tableMatch![0]).not.toContain(secretToken);
    expect(tableMatch![0]).not.toContain("app-id-123");
    // The existing RUM form remains intact right below the table.
    expect(html).toContain("Datadog RUM (browser monitoring)");
  });
});
