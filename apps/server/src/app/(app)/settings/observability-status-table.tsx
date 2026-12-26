import { Check, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CustomRumStatus } from "@/lib/telemetry/rum";

export interface OtelStatus {
  enabled: boolean;
  endpoint: string | null;
  serviceName?: string;
}

const FALLBACK_SERVICE_NAME = "home-cms";
const DEFAULT_RUM_SITE = "datadoghq.com";

type StatusVariant = "enabled" | "configured" | "default" | "disabled" | "inactive";

const STATUS_META: Record<
  StatusVariant,
  { label: string; badgeVariant: "default" | "secondary" | "outline"; active: boolean }
> = {
  enabled: { label: "Enabled", badgeVariant: "default", active: true },
  configured: { label: "Configured", badgeVariant: "default", active: true },
  default: { label: "Default", badgeVariant: "outline", active: false },
  disabled: { label: "Disabled", badgeVariant: "secondary", active: false },
  inactive: { label: "Inactive", badgeVariant: "secondary", active: false },
};

function StatusBadge({ status }: { status: StatusVariant }) {
  const meta = STATUS_META[status];
  return (
    <Badge variant={meta.badgeVariant}>
      {meta.active ? (
        <Check className="h-3 w-3" aria-hidden />
      ) : (
        <Minus className="h-3 w-3" aria-hidden />
      )}
      {meta.label}
    </Badge>
  );
}

/**
 * Read-only summary of server telemetry and browser RUM state.
 * Deliberately accepts no secrets or client tokens so they can never be rendered here.
 */
export function ObservabilityStatusTable({
  otelStatus,
  rumEnabled,
  rumSite,
  customRumStatus,
}: {
  otelStatus: OtelStatus;
  rumEnabled: boolean;
  rumSite: string;
  customRumStatus?: CustomRumStatus;
}) {
  const serviceName = otelStatus.serviceName?.trim() || FALLBACK_SERVICE_NAME;
  const endpointStatus: StatusVariant = !otelStatus.enabled
    ? "inactive"
    : otelStatus.endpoint
      ? "configured"
      : "default";
  const endpointValue = !otelStatus.enabled
    ? "—"
    : otelStatus.endpoint || "Default";
  const resolvedRumSite = rumEnabled ? rumSite.trim() || DEFAULT_RUM_SITE : "—";
  const customRumActive = Boolean(customRumStatus?.configured && customRumStatus.hostname);

  const rows: Array<{
    key: string;
    label: string;
    status: StatusVariant;
    value: string;
    mono?: boolean;
  }> = [
    {
      key: "otel-enabled",
      label: "OpenTelemetry (OTEL_ENABLED)",
      status: otelStatus.enabled ? "enabled" : "disabled",
      value: otelStatus.enabled ? "true" : "false",
      mono: true,
    },
    {
      key: "otlp-endpoint",
      label: "OTLP endpoint",
      status: endpointStatus,
      value: endpointValue,
      mono: Boolean(otelStatus.enabled && otelStatus.endpoint),
    },
    {
      key: "service-name",
      label: "Service name",
      status: otelStatus.enabled ? "configured" : "inactive",
      value: serviceName,
      mono: true,
    },
    {
      key: "rum-enabled",
      label: "Datadog RUM",
      status: rumEnabled ? "enabled" : "disabled",
      value: rumEnabled ? "Enabled" : "Disabled",
    },
    {
      key: "rum-site",
      label: "RUM site",
      status: rumEnabled ? "configured" : "inactive",
      value: resolvedRumSite,
      mono: rumEnabled,
    },
    {
      key: "custom-rum-script",
      label: "Custom script (Browser RUM)",
      status: customRumActive ? "enabled" : "disabled",
      value: customRumActive ? customRumStatus!.hostname! : "Disabled",
      mono: customRumActive,
    },
  ];

  return (
    <div className="space-y-2">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Signal</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell className="text-sm font-medium text-foreground">
                {row.label}
              </TableCell>
              <TableCell>
                <StatusBadge status={row.status} />
              </TableCell>
              <TableCell
                className={
                  row.mono
                    ? "font-mono text-xs text-muted-foreground break-all"
                    : "text-sm text-muted-foreground"
                }
              >
                {row.value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">
        Telemetry and custom browser RUM are configured via container environment variables (not in the web UI) for security — change them in your environment and restart the container to apply
      </p>
    </div>
  );
}
