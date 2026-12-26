"use client";

import { Button } from "@/components/ui/button";
import { openWithFullLoad } from "@/lib/open-page";

export function LogoutButton() {
  async function handleLogout() {
    await fetch("/api/auth/logout-web", { method: "POST" });
    openWithFullLoad("/login");
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleLogout}>
      Log out
    </Button>
  );
}
