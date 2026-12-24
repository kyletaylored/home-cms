"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RouteError, type RouteErrorProps } from "@/components/route-error";

export default function GlobalErrorBoundary(props: RouteErrorProps) {
  const { error } = props;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <RouteError
      {...props}
      fullScreen
      title="Something went wrong"
      secondaryAction={
        <Button variant="outline" onClick={() => (window.location.href = "/")}>
          Home
        </Button>
      }
    />
  );
}
