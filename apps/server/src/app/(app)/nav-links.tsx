"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  ClipboardList,
  ChefHat,
  ShoppingCart,
  ListChecks,
  CheckSquare,
  Star,
  Users,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to admins. The page enforces this too; hiding the link avoids a dead end for everyone else. */
  adminOnly?: boolean;
}

// Settings lives as a normal, fully-visible top-of-list item (previously
// de-emphasized at 60% opacity, pinned to the bottom) — it's a regular
// destination, not an afterthought. "Users" (admin-only) is no longer a
// sidebar item at all; it's linked from within the Settings page instead,
// the same way Gemini/Pexels/OpenAI/Anthropic keys are organized as
// Settings cards rather than their own top-level nav entries.
const NAV_GROUPS: NavLink[][] = [
  [
    { href: "/dashboard", label: "Home", icon: LayoutDashboard },
    { href: "/settings", label: "Settings", icon: Settings, adminOnly: true },
  ],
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
    { href: "/family", label: "Family", icon: Users },
  ],
];

// Kiosk mode's whole point is fewer icons — a curated subset of the full
// nav, always excluding Settings (proxy.ts blocks it outright regardless of
// this list, but there's no reason to show a dead-end icon for it either).
const KIOSK_HREFS = new Set(["/dashboard", "/calendar", "/chores", "/rewards", "/recipes"]);

function filterGroups(groups: NavLink[][], kiosk: boolean, isAdmin: boolean): NavLink[][] {
  const visible = (link: NavLink) => (isAdmin || !link.adminOnly) && (!kiosk || KIOSK_HREFS.has(link.href));
  return groups.map((group) => group.filter(visible)).filter((group) => group.length > 0);
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavButton({ link, active, kiosk }: { link: NavLink; active: boolean; kiosk: boolean }) {
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-[58px] w-full flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-2 text-[10px] font-semibold transition-colors",
        kiosk && "min-h-[64px] text-xs",
        active
          ? "bg-primary-light text-primary-text"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
      {link.label}
    </Link>
  );
}

// isAdmin hides adminOnly links (Settings, which only admins can open).
export function SidebarNav({ isAdmin = false, kiosk = false }: { isAdmin?: boolean; kiosk?: boolean }) {
  const pathname = usePathname();
  const groups = filterGroups(NAV_GROUPS, kiosk, isAdmin);

  return (
    // overflow-y-auto + min-h-0 (required for a flex child to actually
    // shrink and scroll instead of overflowing its flex parent) so a
    // growing link list scrolls internally instead of pushing anything
    // below it off-screen. The mask-image gradient is a CSS-only
    // scroll-affordance hint (no JS scroll listener needed) — barely
    // visible when there's nothing to scroll, present once content
    // overflows.
    <nav
      className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto py-1 [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-12px),transparent)]"
    >
      {groups.map((group, i) => (
        <div key={i} className="flex flex-col gap-1">
          {i > 0 && <hr className="mx-auto my-1.5 w-12 border-border" />}
          {group.map((link) => (
            <NavButton key={link.href} link={link} active={isActive(pathname, link.href)} kiosk={kiosk} />
          ))}
        </div>
      ))}
    </nav>
  );
}

// The horizontal counterpart to SidebarNav — a real bottom tab bar (sticky
// to the viewport bottom, border-t instead of a border-b like the header
// has), not a bar sitting at the top of the content area under the header.
// layout.tsx controls *when* this is shown (vs. the vertical sidebar) via
// the className it passes in — orientation-based ("auto") or forced
// ("horizontal") — so this component only owns the bar's own look, not the
// show/hide logic.
export function BottomNavBar({
  className,
  isAdmin = false,
  kiosk = false,
}: {
  className?: string;
  isAdmin?: boolean;
  kiosk?: boolean;
}) {
  const pathname = usePathname();
  const links = filterGroups(NAV_GROUPS, kiosk, isAdmin).flat();

  return (
    <nav
      className={cn(
        "sticky bottom-0 z-10 flex justify-around overflow-x-auto border-t border-border bg-card py-2",
        className,
      )}
    >
      {links.map((link) => {
        const Icon = link.icon;
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-0.5 text-[10px] font-medium text-muted-foreground",
              kiosk && "min-h-[56px] min-w-[72px] justify-center text-xs",
              active && "font-semibold text-primary",
            )}
          >
            <Icon className={kiosk ? "h-5 w-5" : "h-4 w-4"} aria-hidden />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
