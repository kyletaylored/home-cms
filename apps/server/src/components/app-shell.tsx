import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";
import { UserAvatar } from "@/components/user-avatar";

/** The desktop and tablet rail: the logo mark, then the navigation. The app layout decides when it shows. */
export function AppSidebar({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    // sticky + h-screen pins the rail to the viewport height, independent of how tall the scrollable
    // main content grows, so a long page never pushes Settings off-screen.
    <aside
      className={cn(
        "sticky top-0 h-screen w-24 shrink-0 flex-col items-center bg-primary-strong py-4",
        className,
      )}
    >
      <BrandMark onStrong className="mb-6 h-10 w-10 shrink-0" />
      {children}
    </aside>
  );
}

/**
 * The top bar: household name on the left, then the profile link and log out. The phone bar is below
 * the md breakpoint and carries no bell; from md up the bar also shows `notifications`. `logout` and
 * `notifications` are slots because they talk to the API.
 */
export function AppHeader({
  householdName,
  userName,
  avatarSrc,
  showProfile = true,
  logout,
  notifications,
}: {
  householdName: string;
  userName: string;
  avatarSrc?: string | null;
  /** Off on a paired kitchen screen, which belongs to nobody. */
  showProfile?: boolean;
  /** Left out in kiosk mode, where one stray tap would sign the shared screen out. */
  logout?: React.ReactNode;
  notifications?: React.ReactNode;
}) {
  return (
    <>
      <header className="flex h-14 items-center justify-between bg-primary-strong px-4 text-primary-strong-foreground md:hidden">
        <p className="flex min-w-0 items-center gap-2 truncate font-medium">
          <BrandMark onStrong className="h-5 w-5 shrink-0" /> {householdName}
        </p>
        <div className="flex items-center gap-1">
          {showProfile && (
            <Link
              href="/profile"
              className="flex h-11 w-11 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-strong-foreground"
              aria-label="View profile"
            >
              <UserAvatar name={userName} src={avatarSrc} size="sm" className="ring-2 ring-primary-strong-foreground" />
            </Link>
          )}
          {logout}
        </div>
      </header>
      {/* The old header carried a "Search..." box that was a plain span with no behaviour; it is gone
          until search exists. */}
      <header className="hidden h-14 items-center justify-between gap-3 border-b bg-card px-6 md:flex">
        <p className="flex items-center gap-2 text-base font-medium">
          <BrandMark className="h-5 w-5 shrink-0" /> {householdName}
        </p>
        <div className="flex items-center gap-2">
          {notifications}
          {showProfile && (
            <Link
              href="/profile"
              className="flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="View profile"
            >
              <UserAvatar name={userName} src={avatarSrc} size="sm" />
            </Link>
          )}
          {logout}
        </div>
      </header>
    </>
  );
}
