import Link from "next/link";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { Leaf } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/rbac";
import { getSetting } from "@/lib/db/settings";
import { db } from "@/lib/db/client";
import { SETTING_KEYS, familyMembers, uiPreferences } from "@/lib/db/schema";
import { resolveAvatarSrc } from "@/lib/avatar";
import { UserAvatar } from "@/components/user-avatar";
import { getUnitsPreferences } from "@/lib/units/getUnitsPreferences";
import { UnitsProvider } from "@/lib/units/units-context";
import { LogoutButton } from "./logout-button";
import { SidebarNav, BottomNavBar } from "./nav-links";
import { NotificationBell } from "./notification-bell";

type NavOrientation = "auto" | "vertical" | "horizontal";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const householdName = (await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)) ?? "Our Family";
  const avatarSrc = resolveAvatarSrc(user);
  const isAdmin = hasRole(user, "admin");
  const isKiosk = (await cookies()).get("kiosk_mode")?.value === "1";
  const units = await getUnitsPreferences();

  const member = await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, user.id) });
  const pref = member
    ? await db.query.uiPreferences.findFirst({ where: eq(uiPreferences.memberId, member.id) })
    : null;
  const navOrientation: NavOrientation = (pref?.navOrientation as NavOrientation | undefined) ?? "auto";

  // 'auto' follows the viewport's actual orientation via CSS
  // (portrait:/landscape: variants) — no JS orientation detection, so it
  // works on first paint and updates live if the device rotates. Forced
  // 'vertical'/'horizontal' override that and always render the same way
  // regardless of orientation. Both the sidebar and the bottom bar are
  // always in the DOM; only one is ever visible at a time per these classes.
  const containerClass =
    navOrientation === "vertical"
      ? "flex-row"
      : navOrientation === "horizontal"
        ? "flex-col"
        : "flex-col landscape:flex-row";
  const asideClass =
    navOrientation === "vertical" ? "flex" : navOrientation === "horizontal" ? "hidden" : "hidden landscape:flex";
  const bottomBarClass =
    navOrientation === "vertical" ? "hidden" : navOrientation === "horizontal" ? "flex" : "flex landscape:hidden";

  return (
    <UnitsProvider value={units}>
      <div className={`flex min-h-screen ${containerClass}`}>
        {/* sticky + h-screen pins the sidebar to the viewport height, independent
            of how tall the scrollable main content area grows — previously this
            was a plain flex child stretched to match its sibling's height, so a
            long page pushed Settings/profile off-screen along with it. */}
        <aside
          className={`sticky top-0 h-screen w-24 shrink-0 flex-col items-center border-r border-border bg-card py-4 ${asideClass}`}
        >
          <div
            className="mb-6 flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"
            aria-hidden
          >
            <Leaf className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <SidebarNav isAdmin={isAdmin} kiosk={isKiosk} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
            <p className="flex min-w-0 items-center gap-2 truncate font-medium">
              <Leaf className="h-4 w-4 text-primary" aria-hidden /> {householdName}
            </p>
            <div className="flex items-center gap-1">
              <Link
                href="/profile"
                className="flex h-11 w-11 items-center justify-center"
                aria-label="View profile"
              >
                <UserAvatar name={user.name} src={avatarSrc} size="sm" />
              </Link>
              <LogoutButton />
            </div>
          </header>
          {/* The old header carried a "Search..." box that was a plain span with no behaviour; it's gone
              until search exists. */}
          <header className="hidden h-14 items-center justify-between gap-3 border-b bg-card px-6 md:flex">
            <p className="flex items-center gap-2 text-base font-medium">
              <Leaf className="h-4 w-4 text-primary" aria-hidden /> {householdName}
            </p>
            <div className="flex items-center gap-2">
              <NotificationBell />
              <Link
                href="/profile"
                className="flex h-10 w-10 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="View profile"
              >
                <UserAvatar name={user.name} src={avatarSrc} size="sm" />
              </Link>
              <LogoutButton />
            </div>
          </header>
          <main className="flex-1 bg-background p-4 md:p-8">{children}</main>
          <BottomNavBar className={bottomBarClass} isAdmin={isAdmin} kiosk={isKiosk} />
        </div>
      </div>
    </UnitsProvider>
  );
}
