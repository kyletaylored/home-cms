import Link from "next/link";
import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/user-avatar";

/** The desktop and tablet rail: the leaf mark, then the navigation. The app layout decides when it shows. */
export function AppSidebar({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    // sticky + h-screen pins the rail to the viewport height, independent of how tall the scrollable
    // main content grows, so a long page never pushes Settings off-screen.
    <aside
      className={cn(
        "sticky top-0 h-screen w-24 shrink-0 flex-col items-center border-r border-border bg-card py-4",
        className,
      )}
    >
      <div
        className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"
        aria-hidden
      >
        <Leaf className="h-5 w-5" strokeWidth={1.75} />
      </div>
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
  logout,
  notifications,
}: {
  householdName: string;
  userName: string;
  avatarSrc?: string | null;
  /** Left out in kiosk mode, where one stray tap would sign the shared screen out. */
  logout?: React.ReactNode;
  notifications?: React.ReactNode;
}) {
  return (
    <>
      <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
        <p className="flex min-w-0 items-center gap-2 truncate font-medium">
          <Leaf className="h-4 w-4 text-primary" aria-hidden /> {householdName}
        </p>
        <div className="flex items-center gap-1">
          <Link
            href="/profile"
            className="flex h-11 w-11 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="View profile"
          >
            <UserAvatar name={userName} src={avatarSrc} size="sm" />
          </Link>
          {logout}
        </div>
      </header>
      {/* The old header carried a "Search..." box that was a plain span with no behaviour; it is gone
          until search exists. */}
      <header className="hidden h-14 items-center justify-between gap-3 border-b bg-card px-6 md:flex">
        <p className="flex items-center gap-2 text-base font-medium">
          <Leaf className="h-4 w-4 text-primary" aria-hidden /> {householdName}
        </p>
        <div className="flex items-center gap-2">
          {notifications}
          <Link
            href="/profile"
            className="flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="View profile"
          >
            <UserAvatar name={userName} src={avatarSrc} size="sm" />
          </Link>
          {logout}
        </div>
      </header>
    </>
  );
}
