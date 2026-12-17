import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/avatar-shared";
import { cn } from "@/lib/utils";

// Takes an already-resolved `src` rather than computing Gravatar itself —
// that computation uses node:crypto and must happen in a Server Component
// or API route (see resolveAvatarSrc in lib/avatar.ts), never in this
// component, since it's also used from Client Components (e.g. the profile
// form's live preview after an upload) where node:crypto isn't bundleable.
//
// If `src` is missing or the image fails to load, Radix's Avatar swaps in the initials fallback.
// `color` is the member's avatarColor: it fills the initials background with pure white initials
// (4.5:1 or better for every MEMBER_COLORS entry), not the theme foreground. Without it the fallback is the leaf green.
export function UserAvatar({
  name,
  src,
  size = "default",
  color,
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "default" | "lg" | "xl";
  color?: string | null;
  className?: string;
}) {
  return (
    <Avatar size={size} className={cn(className)}>
      {src && <AvatarImage src={src} alt={name} />}
      <AvatarFallback style={color ? { backgroundColor: color, color: "#fff" } : undefined}>
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
