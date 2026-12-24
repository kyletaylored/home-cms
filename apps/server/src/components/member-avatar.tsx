import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { initials } from "@/lib/avatar-shared";
import { cn } from "@/lib/utils";

/**
 * A family member's round marker in their own colour: their icon if they chose one, otherwise their
 * initials. Decorative: the member's name always sits beside it, so identity never rests on colour.
 */
export function MemberAvatar({
  name,
  icon,
  avatarColor,
  className,
}: {
  name: string;
  icon?: string | null;
  avatarColor: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-medium text-white",
        className,
      )}
      style={{ backgroundColor: avatarColor ?? DEFAULT_MEMBER_COLOR }}
      aria-hidden
    >
      {icon || initials(name)}
    </span>
  );
}
