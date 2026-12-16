"use client";

import { useState } from "react";
import { MEMBER_COLORS } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { AvatarGroup } from "@/components/ui/avatar-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListItem } from "@/components/ui/list-item";
import { Pagination, pageCount } from "@/components/ui/pagination";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MemberDot } from "@/components/member-dot";
import { UserAvatar } from "@/components/user-avatar";
import { Code, Section, Specimen } from "./specimen";

const [BLUE, TEAL, MOSS, HONEY, TERRA, RASP] = MEMBER_COLORS;

const FAMILY = [
  { name: "Maple Reed", color: BLUE },
  { name: "Sam Reed", color: TEAL },
  { name: "Juno Reed", color: MOSS },
  { name: "Ivy Reed", color: HONEY },
  { name: "Theo Reed", color: TERRA },
  { name: "Nora Reed", color: RASP },
];

const BROKEN_IMAGE = "/definitely-missing-avatar.png";

export function AlertsSection() {
  const [retries, setRetries] = useState(0);
  return (
    <Section
      id="alerts"
      title="Alerts and inline messages"
      description="A message that stays on the page until the condition is gone. Every variant has an icon and words; warning and info are plain text, success is the accent, error is destructive."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen label="Alert info" source="components/ui/alert.tsx" isNew rule="Toast is temporary, Alert persists, Badge is metadata. If the user needs to act on it or may miss it, use an Alert.">
          <Alert title="Calendar sync paused">Sync resumes when the server is back online.</Alert>
        </Specimen>
        <Specimen label="Alert success" rule="Success is the accent on a light fill, with a check. Use it for a result the user should still see on return.">
          <Alert variant="success" title="Backup saved">Last backup finished at 6:00 am.</Alert>
        </Specimen>
        <Specimen label="Alert warning" rule="Warning is foreground text with a triangle icon, never amber. Say what may go wrong and what to do.">
          <Alert variant="warning" title="Shared pantry is low">Three recipes this week need ingredients you are out of.</Alert>
        </Specimen>
        <Specimen label="Alert error with action" rule="Error is destructive text with an alert icon (announced as role=alert). Offer one action, such as Try again.">
          <Alert
            variant="error"
            title="Could not save the recipe"
            action={
              <Button size="sm" variant="outline" onClick={() => setRetries((n) => n + 1)}>
                Try again
              </Button>
            }
          >
            What you typed is still here.{retries > 0 && ` Tried ${retries} time${retries > 1 ? "s" : ""}.`}
          </Alert>
        </Specimen>
        <Specimen label="Alert dismissible" rule="Dismissible alerts are for notices that can be ignored. Errors that block work are not dismissible.">
          <Alert variant="info" dismissible>
            Week starts on Monday in this calendar.
          </Alert>
        </Specimen>
        <Specimen label="Toast, Alert, Badge" rule="Toast confirms an action and disappears. Alert persists. Badge labels an item and never carries a sentence.">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline">Vegetarian</Badge>
            <span>metadata</span>
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function LoadingAndProgressSection() {
  return (
    <Section
      id="loading-and-progress"
      title="Loading and progress"
      description="Skeletons stand in for content that is on its way. Progress reports a known amount."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen label="Skeleton" source="components/ui/skeleton.tsx" isNew rule="Match the final layout: same height, width and count as the content it replaces, so nothing jumps. The pulse stops under prefers-reduced-motion.">
          <div aria-busy="true" aria-label="Loading chores" className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </Specimen>
        <Specimen label="Progress determinate" source="components/ui/progress.tsx" isNew rule="Determinate only. Show the value as text beside the bar; aria-valuenow comes from Radix. Use a skeleton, not an invented percentage, when the amount is unknown.">
          <div className="space-y-4">
            <Progress label="Chores done today" valueText="3 of 5" value={60} />
            <Progress label="Weekly meals planned" value={25} />
            <Progress aria-label="Upload" value={100} />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function AvatarsSection() {
  return (
    <Section
      id="avatars"
      title="Avatars"
      description="A person's photo, or their initials on their colour. A broken or missing image falls back to initials instead of an empty circle."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen label="Avatar group" source="components/ui/avatar-group.tsx" isNew rule="Overlap with a background ring, show up to four, then +N. The group is named with everyone in it ('Maple Reed, Sam Reed and 4 more') so the overflow is never lost.">
          <div className="space-y-3">
            <AvatarGroup members={FAMILY.slice(0, 3)} />
            <AvatarGroup members={FAMILY} max={4} />
            <AvatarGroup members={FAMILY} max={4} size="sm" />
          </div>
        </Specimen>
        <Specimen label="Image error falls back" source="components/user-avatar.tsx" isNew rule="Always pass the name. If src is empty or fails to load, the initials show on the member's colour (or the leaf green when there is none).">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <UserAvatar name="Maple Reed" src={BROKEN_IMAGE} color={BLUE} />
              <span className="text-xs text-muted-foreground">Broken src</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <UserAvatar name="Sam Reed" color={TEAL} />
              <span className="text-xs text-muted-foreground">No src</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <UserAvatar name="Juno Reed" />
              <span className="text-xs text-muted-foreground">No colour</span>
            </div>
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

const CHORES = [
  { id: "1", chore: "Empty dishwasher", who: "Sam", color: TEAL as string | null, points: 5 },
  { id: "2", chore: "Water plants", who: "Maple", color: BLUE as string | null, points: 3 },
  { id: "3", chore: "Take out recycling", who: "Unassigned", color: null, points: 4 },
];

export function ListsAndTablesSection() {
  return (
    <Section
      id="lists-and-tables"
      title="Lists and tables"
      description="A list item is one row with a leading marker, text and trailing meta. A table is for comparing columns of the same kind of thing."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen label="List item, static and interactive" source="components/ui/list-item.tsx" isNew rule="Static rows show information; interactive rows are a link or button with hover and focus ring. Colour belongs to the person, via MemberDot or an avatar.">
          <ul className="space-y-1">
            <li>
              <ListItem leading={<MemberDot color={TEAL} />} title="Empty dishwasher" description="Sam, due today" trailing="5 pts" />
            </li>
            <li>
              <ListItem leading={<UserAvatar name="Maple Reed" color={BLUE} size="sm" />} title="Water plants" description="Maple, due tomorrow" trailing="3 pts" onClick={() => {}} />
            </li>
            <li>
              <ListItem leading={<MemberDot color={null} />} title="Take out recycling" description="Unassigned" href="#lists-and-tables" />
            </li>
            <li>
              <ListItem kiosk leading={<MemberDot color={RASP} />} title="Kiosk row, 56px" trailing="2 pts" onClick={() => {}} />
            </li>
          </ul>
        </Specimen>
        <Specimen label="Table, empty" source="components/ui/table.tsx" isNew rule="An empty table keeps its header and says what is empty in one row, with the next step.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chore</TableHead>
                <TableHead numeric>Points</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableEmpty colSpan={2}>No chores yet. Add the first one.</TableEmpty>
            </TableBody>
          </Table>
        </Specimen>
      </div>
      <Specimen
        label="Table"
        source="components/ui/table.tsx"
        isNew
        rule="Numbers are right-aligned with tabular-nums, in the head and the cells. On a phone the table scrolls sideways inside its own card, never the page; for two columns or fewer use list items instead."
        stageClassName="p-0"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chore</TableHead>
              <TableHead>Assigned to</TableHead>
              <TableHead numeric>Points</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {CHORES.map((c) => (
              <TableRow key={c.id}>
                <TableCell>{c.chore}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <MemberDot color={c.color} />
                    {c.who}
                  </span>
                </TableCell>
                <TableCell numeric>{c.points}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Specimen>
      <p className="text-sm text-muted-foreground">
        Header cells are <Code>scope=&quot;col&quot;</Code> and muted at <Code>text-xs</Code>; rows step to <Code>bg-secondary</Code> on hover.
      </p>
    </Section>
  );
}

export function PaginationSection() {
  const [page, setPage] = useState(5);
  const [few, setFew] = useState(1);
  return (
    <Section
      id="pagination"
      title="Pagination"
      description="Matches the API: a 1-based page, a limit and a total, so the page count is total divided by limit, rounded up."
    >
      <div className="grid gap-5">
        <Specimen label="Pagination" source="components/ui/pagination.tsx" isNew rule="First, last and the current page with its neighbours; gaps are an ellipsis. The current page has aria-current. Below sm it collapses to Page N of M with 44px buttons.">
          <div className="space-y-4">
            <Pagination page={page} pages={pageCount(212, 24)} onPageChange={setPage} />
            <Pagination page={few} pages={3} onPageChange={setFew} />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function DataDisplaySections() {
  return (
    <>
      <AlertsSection />
      <LoadingAndProgressSection />
      <AvatarsSection />
      <ListsAndTablesSection />
      <PaginationSection />
    </>
  );
}
