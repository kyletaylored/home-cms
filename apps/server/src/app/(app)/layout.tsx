import { cookies } from "next/headers";
import { parseIdleScreen } from "@home-cms/shared";
import { eq } from "drizzle-orm";
import { requireUserOrDevice } from "@/lib/auth/session";
import { hasRole, isChild } from "@/lib/auth/rbac";
import { getSetting } from "@/lib/db/settings";
import { db } from "@/lib/db/client";
import { SETTING_KEYS, familyMembers, uiPreferences } from "@/lib/db/schema";
import { resolveAvatarSrc } from "@/lib/avatar";
import { AppHeader, AppSidebar } from "@/components/app-shell";
import { getUnitsPreferences } from "@/lib/units/getUnitsPreferences";
import { UnitsProvider } from "@/lib/units/units-context";
import { ScreenModeProvider } from "@/components/screen-mode";
import { KeepFresh } from "@/components/keep-fresh";
import { IdleScreen } from "@/components/idle-screen";
import { householdTimeZone } from "@/lib/date-household";
import { LogoutButton } from "./logout-button";
import { SidebarNav, BottomNavBar } from "./nav-links";
import { NotificationBell } from "./notification-bell";

type NavOrientation = "auto" | "vertical" | "horizontal";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireUserOrDevice();
  const householdName = (await getSetting(SETTING_KEYS.HOUSEHOLD_NAME)) ?? "Our Family";
  const isDevice = actor.kind === "device";
  const avatarSrc = actor.kind === "user" ? resolveAvatarSrc(actor.user) : null;
  const userName = actor.kind === "user" ? actor.user.name : actor.device.name;
  // An admin sees all of Settings, a family manager only AI assistants.
  const canOpenSettings = actor.kind === "user" && hasRole(actor.user, "family_manager");
  const child = actor.kind === "user" && isChild(actor.user);
  const isKiosk = isDevice || (await cookies()).get("kiosk_mode")?.value === "1";
  const units = await getUnitsPreferences();

  const member =
    actor.kind === "user"
      ? await db.query.familyMembers.findFirst({ where: eq(familyMembers.userId, actor.user.id) })
      : null;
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
    <ScreenModeProvider value={isDevice || child}>
    <UnitsProvider value={units}>
      {/* data-kiosk-mode switches on the 56px targets (--touch-target) and the kiosk: variant in globals.css. */}
      <div data-kiosk-mode={isKiosk ? "" : undefined} className={`flex min-h-screen ${containerClass}`}>
        <KeepFresh />
        {isKiosk && (
          <IdleScreen
            settings={parseIdleScreen(await getSetting(SETTING_KEYS.IDLE_SCREEN))}
            timeZone={await householdTimeZone()}
            hour12={units.timeFormat === "12h"}
          />
        )}
        <AppSidebar className={asideClass}>
          <SidebarNav canOpenSettings={canOpenSettings} kiosk={isKiosk} child={child} />
        </AppSidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            householdName={householdName}
            userName={userName}
            avatarSrc={avatarSrc}
            showProfile={!isDevice && !child}
            logout={isKiosk ? undefined : <LogoutButton />}
            notifications={isDevice ? undefined : <NotificationBell canChoose={!child} />}
          />
          <main className="flex-1 bg-background p-4 md:p-8">{children}</main>
          <BottomNavBar className={bottomBarClass} canOpenSettings={canOpenSettings} kiosk={isKiosk} child={child} />
        </div>
      </div>
    </UnitsProvider>
    </ScreenModeProvider>
  );
}
