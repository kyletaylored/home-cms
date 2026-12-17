"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/error-panel";

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorPanel
      fullScreen
      title="Something went wrong"
      description="An unexpected error occurred. You can try again, or head back to the home page."
      actions={
        <>
          <Button variant="outline" onClick={() => (window.location.href = "/")}>
            Home
          </Button>
          <Button onClick={() => reset()}>Try again</Button>
        </>
      }
    />
  );
}
