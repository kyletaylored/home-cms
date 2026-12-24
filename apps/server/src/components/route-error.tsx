"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/error-panel";
import { serverIsUp } from "@/components/keep-fresh";

/** The props Next passes to an `error.tsx` file. */
export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const RETRY_EVERY_MS = 30_000;

/** Tries again by itself, so a kitchen screen recovers from a passing failure with nobody there to tap. */
function AutoRetry({ retry }: { retry: () => void }) {
  useEffect(() => {
    const interval = setInterval(async () => {
      if (document.visibilityState === "visible" && (await serverIsUp())) retry();
    }, RETRY_EVERY_MS);
    return () => clearInterval(interval);
  });
  return null;
}

/**
 * The body of every `error.tsx`. It never shows `error.message`: in production that is either Next's
 * long generic text or raw technical detail. The digest is shown instead, to match the server log.
 */
export function RouteError({
  error,
  reset,
  title,
  fullScreen,
  secondaryAction,
}: RouteErrorProps & { title: string; fullScreen?: boolean; secondaryAction?: React.ReactNode }) {
  const router = useRouter();

  // Both are needed, in one transition: refresh() refetches the server data but leaves the error on
  // screen, and reset() clears the error but would render the same failed data again.
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <ErrorPanel
      fullScreen={fullScreen}
      title={title}
      description="Try again, or reload the page if that doesn't help."
      code={error.digest}
      actions={
        <>
          {secondaryAction}
          <Button onClick={retry}>Try again</Button>
          <AutoRetry retry={retry} />
        </>
      }
    />
  );
}
