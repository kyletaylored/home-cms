"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SettingsNavItem {
  id: string;
  label: string;
  tone?: "default" | "danger";
}

export const SETTINGS_SECTIONS: readonly SettingsNavItem[] = [
  { id: "users", label: "Users" },
  { id: "screens", label: "Screens" },
  { id: "idle-screen", label: "Idle screen" },
  { id: "assistants", label: "AI assistants" },
  { id: "appearance", label: "Appearance" },
  { id: "navigation", label: "Navigation" },
  { id: "household", label: "Household" },
  { id: "units", label: "Units" },
  { id: "ai-providers", label: "AI providers" },
  { id: "pexels", label: "Recipe photos" },
  { id: "google-oauth", label: "Google OAuth" },
  { id: "google-calendar", label: "Google Calendar" },
  { id: "email", label: "Email" },
  { id: "observability", label: "Observability" },
  { id: "custom-code", label: "Custom code" },
  { id: "kids-pin", label: "Kids mode PIN" },
  { id: "backups", label: "Backups" },
  { id: "scheduled-jobs", label: "Scheduled jobs" },
  { id: "updates", label: "Updates" },
  { id: "danger-zone", label: "Danger zone", tone: "danger" },
];

export const BOTTOM_SCROLL_THRESHOLD_PX = 40;

export function isNearPageBottom(
  innerHeight: number,
  scrollY: number,
  scrollHeight: number,
  threshold = BOTTOM_SCROLL_THRESHOLD_PX,
): boolean {
  return scrollHeight > 0 && innerHeight + scrollY >= scrollHeight - threshold;
}

export function SettingsSectionNav({
  sections,
  className,
}: {
  sections: readonly SettingsNavItem[];
  className?: string;
}) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? "");
  const navRef = useRef<HTMLElement>(null);
  const sectionIdsKey = sections.map((section) => section.id).join(",");

  useEffect(() => {
    if (!sectionIdsKey) return;

    const sectionIds = sectionIdsKey.split(",");
    const lastId = sectionIds[sectionIds.length - 1];

    const syncFromHash = () => {
      const hashId = window.location.hash.replace(/^#/, "");
      if (hashId && sectionIds.includes(hashId)) {
        setActiveId(hashId);
      }
    };

    const handleScroll = () => {
      if (
        lastId &&
        isNearPageBottom(
          window.innerHeight,
          window.scrollY,
          document.documentElement.scrollHeight,
        )
      ) {
        setActiveId(lastId);
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      const hashId = window.location.hash.replace(/^#/, "");
      if (hashId && sectionIds.includes(hashId)) {
        setActiveId(hashId);
      } else {
        handleScroll();
      }
    });

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("scroll", handleScroll, { passive: true });

    if (typeof IntersectionObserver === "undefined") {
      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("hashchange", syncFromHash);
        window.removeEventListener("scroll", handleScroll);
      };
    }

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visible.add(entry.target.id);
          } else {
            visible.delete(entry.target.id);
          }
        }
        if (
          lastId &&
          isNearPageBottom(
            window.innerHeight,
            window.scrollY,
            document.documentElement.scrollHeight,
          )
        ) {
          setActiveId(lastId);
          return;
        }
        const topmost = sectionIds.find((id) => visible.has(id));
        if (topmost) {
          setActiveId(topmost);
        }
      },
      {
        rootMargin: "-15% 0px -70% 0px",
        threshold: 0,
      },
    );

    for (const id of sectionIds) {
      const element = document.getElementById(id);
      if (element) {
        observer.observe(element);
      }
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("scroll", handleScroll);
      observer.disconnect();
    };
  }, [sectionIdsKey]);

  // The menu scrolls by itself when the window is too short for it. Not scrollIntoView, which would stop the page's own
  // smooth scroll to a section.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector("[aria-current]");
    if (!nav || !link) return;
    const box = nav.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.top < box.top) nav.scrollTop -= box.top - linkBox.top;
    else if (linkBox.bottom > box.bottom) nav.scrollTop += linkBox.bottom - box.bottom;
  }, [activeId]);

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    const target = typeof document !== "undefined" ? document.getElementById(id) : null;
    if (!target) return;

    e.preventDefault();
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    target.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });

    if (typeof window !== "undefined" && window.history?.replaceState) {
      window.history.replaceState(null, "", `#${id}`);
    }
    setActiveId(id);
  }

  return (
    <nav
      ref={navRef}
      aria-label="Settings sections"
      className={cn(
        // The padding, taken back by the margin, leaves room for the focus ring.
        "min-w-0 lg:sticky lg:top-5 lg:-m-1 lg:max-h-[calc(100dvh-2.5rem)] lg:w-50 lg:shrink-0 lg:self-start lg:overflow-y-auto lg:p-1",
        className,
      )}
    >
      <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:pb-0">
        {sections.map((section) => {
          const isActive = activeId === section.id;
          const isDanger = section.tone === "danger";

          return (
            <li key={section.id} className="shrink-0 lg:w-full">
              <a
                href={`#${section.id}`}
                aria-current={isActive ? "location" : undefined}
                onClick={(e) => handleClick(e, section.id)}
                className={cn(
                  "inline-flex min-h-(--touch-target) items-center whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:w-full",
                  isActive
                    ? isDanger
                      ? "bg-secondary font-medium text-destructive"
                      : "bg-primary-light font-medium text-primary-text"
                    : isDanger
                      ? "text-destructive/80 hover:bg-secondary hover:text-destructive"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
