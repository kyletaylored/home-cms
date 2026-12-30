"use client";

import Link from "next/link";
import { useState } from "react";
import {
  MoreHorizontal,
  LayoutDashboard,
  Calendar,
  ClipboardList,
  ChefHat,
  ShoppingCart,
  ListChecks,
  CheckSquare,
  Star,
  Users,
  Vote,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to admins and family managers. The page enforces this too; hiding the link avoids a dead end for everyone else. */
  managersOnly?: boolean;
}

// Daily destinations first, grouped by what a family does: plan the week, cook and shop, run the
// house. Settings (not for household members) sits on its own at the bottom of the rail, still at full strength:
// it's a real destination, just not a daily one. "Users" is linked from inside Settings.
export const NAV_GROUPS: NavLink[][] = [
  [{ href: "/dashboard", label: "Home", icon: LayoutDashboard }],
  [
    { href: "/calendar", label: "Calendar", icon: Calendar },
    { href: "/planner", label: "Planner", icon: ClipboardList },
  ],
  [
    { href: "/recipes", label: "Recipes", icon: ChefHat },
    { href: "/shopping", label: "Shopping", icon: ShoppingCart },
    { href: "/lists", label: "Lists", icon: ListChecks },
  ],
  [
    { href: "/chores", label: "Chores", icon: CheckSquare },
    { href: "/rewards", label: "Rewards", icon: Star },
    { href: "/polls", label: "Polls", icon: Vote },
    { href: "/family", label: "Family", icon: Users },
  ],
];
export const SETTINGS_LINK: NavLink = { href: "/settings", label: "Settings", icon: Settings, managersOnly: true };

// On a phone the bottom bar holds the four daily tabs plus "More"; everything else opens in a sheet.
export const PHONE_TABS = new Set(["/dashboard", "/calendar", "/planner", "/chores"]);

// Kiosk mode's whole point is fewer icons — a curated subset of the full
// nav, always excluding Settings (proxy.ts blocks it outright regardless of
// this list, but there's no reason to show a dead-end icon for it either).
export const KIOSK_HREFS = new Set(["/dashboard", "/calendar", "/chores", "/rewards", "/polls", "/recipes"]);

// A child gets the pages a kitchen screen opens, one of which (Lists) isn't in the kiosk navigation.
export const CHILD_HREFS = new Set([...KIOSK_HREFS, "/lists"]);

export function filterGroups(groups: NavLink[][], kiosk: boolean, canOpenSettings: boolean, child = false): NavLink[][] {
  const only = child ? CHILD_HREFS : kiosk ? KIOSK_HREFS : null;
  const visible = (link: NavLink) => (canOpenSettings || !link.managersOnly) && (!only || only.has(link.href));
  return groups.map((group) => group.filter(visible)).filter((group) => group.length > 0);
}

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavButton({ link, active, kiosk }: { link: NavLink; active: boolean; kiosk: boolean }) {
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-xs font-medium leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-strong-foreground",
        kiosk && "min-h-16",
        active
          ? "bg-primary-strong-foreground font-semibold text-primary-strong focus-visible:ring-primary-strong"
          : "text-primary-strong-foreground hover:bg-primary-strong-foreground/15 active:bg-primary-strong-foreground/25",
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      {link.label}
    </Link>
  );
}

// canOpenSettings hides managersOnly links (Settings, which household members cannot open). `pathname` is passed in so
// the design page can render this without a router; nav-links.tsx in the app route reads it from Next.
export function SidebarNavView({
  pathname,
  canOpenSettings = false,
  kiosk = false,
  child = false,
}: {
  pathname: string;
  canOpenSettings?: boolean;
  kiosk?: boolean;
  child?: boolean;
}) {
  const groups = filterGroups(NAV_GROUPS, kiosk, canOpenSettings, child);
  const [settings] = filterGroups([[SETTINGS_LINK]], kiosk, canOpenSettings, child);

  return (
    // overflow-y-auto + min-h-0 lets a long link list scroll inside the rail instead of pushing
    // Settings off-screen on a short display.
    <nav className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-2">
      <div className="flex flex-col gap-4">
        {groups.map((group, i) => (
          <div key={i} className="flex flex-col gap-1">
            {group.map((link) => (
              <NavButton key={link.href} link={link} active={isActive(pathname, link.href)} kiosk={kiosk} />
            ))}
          </div>
        ))}
      </div>
      {settings && (
        <div className="mt-auto flex flex-col gap-1 pt-4">
          {settings.map((link) => (
            <NavButton key={link.href} link={link} active={isActive(pathname, link.href)} kiosk={kiosk} />
          ))}
        </div>
      )}
    </nav>
  );
}

function TabLink({ link, active, kiosk }: { link: NavLink; active: boolean; kiosk: boolean }) {
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "font-semibold text-primary-text" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
      <span className="truncate">{link.label}</span>
    </Link>
  );
}

// The horizontal counterpart to SidebarNavView: a bottom tab bar. the app layout decides *when* it shows
// (orientation-based or forced) through className; this component owns only the bar itself.
// Kiosk mode's trimmed nav fits as tabs on its own. The full nav shows the four daily tabs and a
// "More" sheet with the rest, so labels never collide on a 375px phone.
export function BottomNavView({
  pathname,
  className,
  canOpenSettings = false,
  kiosk = false,
  child = false,
}: {
  pathname: string;
  className?: string;
  canOpenSettings?: boolean;
  kiosk?: boolean;
  child?: boolean;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const links = [...filterGroups(NAV_GROUPS, kiosk, canOpenSettings, child).flat(), ...filterGroups([[SETTINGS_LINK]], kiosk, canOpenSettings, child).flat()];
  const allFit = kiosk || child;
  const tabs = allFit ? links : links.filter((link) => PHONE_TABS.has(link.href));
  const rest = allFit ? [] : links.filter((link) => !PHONE_TABS.has(link.href));
  const restActive = rest.some((link) => isActive(pathname, link.href));

  return (
    <nav
      className={cn(
        "sticky bottom-0 z-10 flex gap-1 border-t border-border bg-card px-2 pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      {tabs.map((link) => (
        <TabLink key={link.href} link={link} active={isActive(pathname, link.href)} kiosk={kiosk} />
      ))}
      {rest.length > 0 && (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger
            className={cn(
              "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              restActive ? "text-primary-text" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            More
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-lg px-4 pb-8 pt-5">
            <SheetTitle className="text-base font-medium">More</SheetTitle>
            <SheetDescription className="mb-3 text-sm text-muted-foreground">Everything else in the app</SheetDescription>
            <div className="grid grid-cols-3 gap-2">
              {rest.map((link) => {
                const Icon = link.icon;
                const active = isActive(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-transparent bg-primary-light text-primary-text" : "bg-card text-foreground hover:bg-secondary",
                    )}
                  >
                    <Icon className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </nav>
  );
}
