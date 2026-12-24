"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/error-panel";

export default function Error({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  return (
    <ErrorPanel
      title="Couldn't load settings"
      description={error.message}
      actions={<Button onClick={() => router.refresh()}>Try again</Button>}
    />
  );
}
