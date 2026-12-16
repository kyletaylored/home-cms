import * as React from "react";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";

export interface AvatarGroupMember {
  name: string;
  src?: string | null;
  /** The member's avatarColor. */
  color?: string | null;
}

const OVERLAP = { sm: "-ml-2", default: "-ml-3" } as const;
const COUNT_SIZE = { sm: "h-8 min-w-8 text-xs", default: "h-10 min-w-10 text-sm" } as const;

/**
 * Overlapping avatars with a "+N" count for the rest. The group is a role="img" named after
 * everyone in it (all names, "Maple, Sam and Kit"), so the individual avatars are hidden from screen readers.
 */
export function AvatarGroup({
  members,
  max = 4,
  size = "default",
  className,
}: {
  members: AvatarGroupMember[];
  max?: number;
  size?: "sm" | "default";
  className?: string;
}) {
  const overflow = members.length > max ? members.length - max : 0;
  // When there is overflow the "+N" takes the last slot.
  const shown = overflow ? members.slice(0, Math.max(max - 1, 1)) : members;
  const hidden = members.length - shown.length;
  const names = members.map((m) => m.name);
  const label =
    names.length <= 1 ? (names[0] ?? "No one") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

  return (
    <div role="img" aria-label={label} className={cn("inline-flex items-center", className)}>
      {shown.map((m, i) => (
        <span key={`${m.name}-${i}`} aria-hidden className={cn("rounded-full ring-2 ring-background", i > 0 && OVERLAP[size])}>
          <UserAvatar name={m.name} src={m.src} color={m.color} size={size} />
        </span>
      ))}
      {hidden > 0 && (
        <span
          aria-hidden
          className={cn(
            "flex items-center justify-center rounded-full bg-secondary px-1.5 tabular-nums text-muted-foreground ring-2 ring-background",
            COUNT_SIZE[size],
            OVERLAP[size],
          )}
        >
          +{hidden}
        </span>
      )}
    </div>
  );
}
