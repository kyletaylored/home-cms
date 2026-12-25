"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export function BulkFetchImagesButton({
  hasPexelsKey,
  missingCount,
  canManage,
}: {
  hasPexelsKey: boolean;
  missingCount: number;
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [fetching, setFetching] = useState(false);

  if (!hasPexelsKey || missingCount <= 0 || !canManage) {
    return null;
  }

  async function handleBulkFetch() {
    setFetching(true);
    try {
      const res = await fetch("/api/recipes/images/bulk-fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          title: json?.error?.message ?? "Could not fetch missing images",
          variant: "destructive",
        });
        return;
      }

      const data = json?.data as
        | {
            updated: number;
            skipped: number;
            failed: number;
            totalMissing: number;
            remainingMissing: number;
          }
        | undefined;
      const updated = data?.updated ?? 0;
      const total = data?.totalMissing ?? missingCount;
      const remaining = data?.remainingMissing ?? 0;

      toast({
        title: `Added images to ${updated} of ${total} recipes`,
        description:
          remaining > 0
            ? `${remaining} more recipes still need images. Run again to continue.`
            : undefined,
      });
      router.refresh();
    } catch {
      toast({
        title: "Could not fetch missing images",
        variant: "destructive",
      });
    } finally {
      setFetching(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-(--touch-target)"
      disabled={fetching}
      onClick={handleBulkFetch}
    >
      <ImagePlus className="mr-2 size-4" aria-hidden="true" />
      {fetching ? "Fetching images..." : `Fetch missing images (${missingCount})`}
    </Button>
  );
}
