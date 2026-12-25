"use client";

import { useState } from "react";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { initials } from "@/lib/avatar-shared";
import { cn } from "@/lib/utils";

/**
 * A family member's round marker: their uploaded photo if available and loaded, otherwise their
 * icon if they chose one, otherwise their initials on their own colour. Decorative: the member's
 * name always sits beside it, so identity never rests on colour.
 */
export function MemberAvatar({
  name,
  icon,
  avatarColor,
  avatarUrl,
  className,
}: {
  name: string;
  icon?: string | null;
  avatarColor: string | null;
  avatarUrl?: string | null;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const showImage = Boolean(avatarUrl) && failedUrl !== avatarUrl;

  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-medium text-white",
        className,
      )}
      style={{ backgroundColor: avatarColor ?? DEFAULT_MEMBER_COLOR }}
      aria-hidden
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl ?? ""}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(avatarUrl ?? null)}
        />
      ) : (
        icon || initials(name)
      )}
    </span>
  );
}
