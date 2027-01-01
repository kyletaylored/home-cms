"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPairingCode, screenApprovalUrl, type DeviceRequestClaim, type DeviceRequestStarted } from "@home-cms/shared";
import { QrCode } from "@/components/qr-code";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { openWithFullLoad } from "@/lib/open-page";

/** How often to look whether a parent has approved this tablet. */
const POLL_MS = 2_500;

async function post<T>(path: string, body?: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { data?: T; error?: { message?: string } } | null;
  return { status: res.status, data: json?.data, message: json?.error?.message };
}

/** Shows a code for a parent to scan with their phone, and opens Home as soon as they approve it. */
export function AskForApproval() {
  const [request, setRequest] = useState<DeviceRequestStarted | null>(null);
  const [problem, setProblem] = useState<{ title: string; text?: string } | null>(null);

  const ask = useCallback(async () => {
    const res = await post<DeviceRequestStarted>("/api/devices/requests").catch(() => null);
    if (res?.data) {
      setProblem(null);
      setRequest(res.data);
    } else {
      setProblem({ title: "Couldn't get a code", text: res?.message ?? "Couldn't reach the server. Try again" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only after the server's answer
    void ask();
  }, [ask]);

  useEffect(() => {
    if (!request) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function look() {
      const res = await post<DeviceRequestClaim>("/api/devices/requests/claim", { secret: request!.secret }).catch(() => null);
      if (stopped) return;
      if (res?.data?.status === "paired") return openWithFullLoad("/dashboard");
      if (res?.status === 401) {
        setRequest(null);
        return setProblem({ title: "This code has expired" });
      }
      timer = setTimeout(look, POLL_MS); // also after an error: the connection may come back
    }
    timer = setTimeout(look, POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [request]);

  if (problem) {
    return (
      <div className="space-y-4">
        <Alert variant="warning" title={problem.title}>
          {problem.text}
        </Alert>
        <Button type="button" className="min-h-(--touch-target) w-full" onClick={() => void ask()}>
          Show a new code
        </Button>
      </div>
    );
  }
  if (!request) return <Skeleton className="mx-auto h-56 w-56 rounded-md" />;
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <QrCode
        text={screenApprovalUrl(window.location.origin, request.code)}
        label="QR code for a parent's phone"
        className="h-56 w-56 rounded-md"
      />
      <p className="text-3xl font-semibold tabular-nums" data-testid="approval-code">
        {formatPairingCode(request.code)}
      </p>
      <p className="text-sm text-muted-foreground">
        Scan this with your phone, or open the Home CMS app and go to Settings, then Kitchen screens. This page opens Home
        when you approve it.
      </p>
    </div>
  );
}
