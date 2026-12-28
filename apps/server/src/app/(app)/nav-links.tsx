"use client";

import { usePathname } from "next/navigation";
import { BottomNavView, SidebarNavView } from "@/components/app-nav";

// The navigation itself lives in components/app-nav.tsx so the design page can render it. These
// wrappers only read the current path from Next's router.
export function SidebarNav(props: { canOpenSettings?: boolean; kiosk?: boolean; child?: boolean }) {
  return <SidebarNavView pathname={usePathname()} {...props} />;
}

export function BottomNavBar(props: { className?: string; canOpenSettings?: boolean; kiosk?: boolean; child?: boolean }) {
  return <BottomNavView pathname={usePathname()} {...props} />;
}
