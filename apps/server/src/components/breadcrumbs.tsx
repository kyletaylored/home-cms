"use client";

import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";

interface HistoryEntry {
  url: string | null;
}
/** The part of the browser's Navigation API used here. */
export interface NavigationHistory {
  currentEntry: { index: number } | null;
  entries(): HistoryEntry[];
}

/** Forms and signed-out pages: going "back" to one of these is never what someone wants. */
const NOT_A_PLACE = /^\/(login|setup|forgot-password|reset-password|pair|kiosk|recipes\/new|recipes\/generate)(\/|$)/;

/**
 * True when the previous page is one of ours and worth returning to, such as the planner or a filtered recipe
 * list. False on a page opened directly, or in a browser without the Navigation API: use the parent page then.
 */
export function canGoBack(navigation: NavigationHistory | undefined, origin: string): boolean {
  if (!navigation?.currentEntry) return false;
  const previous = navigation.entries()[navigation.currentEntry.index - 1];
  if (!previous?.url) return false;
  const url = new URL(previous.url);
  return url.origin === origin && !NOT_A_PLACE.test(url.pathname);
}

/**
 * The way back from any page below a main section: a back button to where you were, and the section it belongs
 * to. Pass it to `PageHeader`'s `parent`, or place it above a hero image. See DESIGN.md.
 */
export function Breadcrumbs({ parent, current }: { parent: { href: string; label: string }; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <Link
        href={parent.href}
        aria-label="Back"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          const { navigation } = window as unknown as { navigation?: NavigationHistory };
          if (!canGoBack(navigation, window.location.origin)) return;
          event.preventDefault();
          window.history.back();
        }}
        className="flex h-10 w-10 min-h-(--touch-target) min-w-(--touch-target) shrink-0 items-center justify-center rounded-md border bg-card transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </Link>
      <ol className="flex min-w-0 items-center gap-1 text-muted-foreground">
        <li className="shrink-0">
          <Link
            href={parent.href}
            className="flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-md px-1 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {parent.label}
          </Link>
        </li>
        <li className="flex min-w-0 items-center gap-1">
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
          <span aria-current="page" className="truncate text-foreground">
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}
