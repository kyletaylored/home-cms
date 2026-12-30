"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import type { Poll } from "@home-cms/shared";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { FilterChip } from "@/components/ui/filter-chip";
import { MemberDot } from "@/components/member-dot";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

export interface PollMember {
  id: string;
  name: string;
  avatarColor: string | null;
}

/** Who is looking: their own member if they are signed in, and whether they vote for nobody else (a child's login). */
export interface PollViewer {
  memberId: string | null;
  onlySelf: boolean;
}

const endTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(
    new Date(iso),
  );

/** The longest a browser timer can wait, about 24 days. */
const MAX_TIMEOUT_MS = 2 ** 31 - 2000;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** A poll's question, choices and voters. On a shared screen you tap your name, then your choice. */
export function PollCard({
  poll,
  members,
  viewer,
  timeZone,
  onChange,
  onStale,
  actions,
  winnerAction,
  bare = false,
}: {
  poll: Poll;
  members: PollMember[];
  viewer: PollViewer;
  timeZone: string;
  onChange: (poll: Poll) => void;
  /** Gets the poll again: it has just ended, or changed on another device. */
  onStale: () => void;
  /** Buttons for managers, beside the question. */
  actions?: React.ReactNode;
  /** A button for managers under each winning choice. */
  winnerAction?: (option: Poll["options"][number]) => React.ReactNode;
  /** Without the card's own border and padding, inside a dashboard widget. */
  bare?: boolean;
}) {
  const { toast } = useToast();
  const own = poll.voters.some((voter) => voter.memberId === viewer.memberId) ? viewer.memberId : null;
  const [voterId, setVoterId] = useState(own);
  const [saving, setSaving] = useState(false);
  const nameOf = (id: string) => members.find((member) => member.id === id)?.name ?? "Someone";
  const colorOf = (id: string) => members.find((member) => member.id === id)?.avatarColor ?? null;
  const votedCount = poll.voters.filter((voter) => voter.voted).length;

  const { open, closesAt } = poll;
  useEffect(() => {
    const wait = closesAt ? Date.parse(closesAt) - Date.now() : 0;
    if (!open || !closesAt || wait > MAX_TIMEOUT_MS) return;
    const timer = setTimeout(onStale, Math.max(wait, 0) + 1000);
    return () => clearTimeout(timer);
  }, [open, closesAt, onStale]);

  async function vote(optionId: string) {
    if (!voterId || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/polls/${encodeURIComponent(poll.id)}/vote`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: voterId, optionId }),
      }).catch(() => null);
      const body = await res?.json().catch(() => null);
      if (!res?.ok || !body?.data) {
        toast({ title: body?.error?.message ?? "Couldn't save the vote", variant: "destructive" });
        if (res?.status === 409 || res?.status === 404) onStale();
        return;
      }
      toast({ title: voterId === own ? "Your vote is saved" : `${nameOf(voterId)}'s vote is saved` });
      setVoterId((current) => (current === voterId ? own : current)); // the next person taps their own name
      onChange(body.data);
    } finally {
      setSaving(false);
    }
  }

  const heading = (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="break-words text-base font-medium">{poll.question}</h3>
        <p className="text-sm text-muted-foreground" suppressHydrationWarning>
          {!poll.open ? "Ended" : poll.closesAt ? `Ends ${endTime(poll.closesAt, timeZone)}` : "Open until someone ends it"}
          {", "}
          {votedCount} of {poll.voters.length} voted
        </p>
      </div>
      {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
    </div>
  );
  const frame = bare ? "space-y-3" : "space-y-4 rounded-lg border border-border bg-card p-6";

  if (!poll.open) {
    const winners = poll.options.filter((option) => option.won).length;
    return (
      <section data-testid="poll-card" className={frame}>
        {heading}
        <ul className="space-y-3">
          {poll.options.map((option) => (
            <li key={option.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0 break-words", option.won && "font-medium")}>
                  {option.label}
                  {option.won && <span className="text-primary-text">{winners > 1 ? " · Tie" : " · Winner"}</span>}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{plural(option.votes ?? 0, "vote")}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary" aria-hidden>
                <div
                  className={cn("h-full rounded-full", option.won ? "bg-primary" : "bg-muted-foreground/40")}
                  style={{ width: `${votedCount ? ((option.votes ?? 0) / votedCount) * 100 : 0}%` }}
                />
              </div>
              {option.won && <AvoidanceFlagList flags={option.avoidanceFlags} />}
              {option.won && winnerAction?.(option)}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section data-testid="poll-card" className={frame}>
      {heading}
      {viewer.onlySelf ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {poll.voters.map((voter) => (
            <li key={voter.memberId} className="inline-flex items-center gap-1.5">
              <MemberDot color={colorOf(voter.memberId)} />
              {nameOf(voter.memberId)}
              {voter.voted && <Voted />}
            </li>
          ))}
        </ul>
      ) : (
        <div role="group" aria-label="Who is voting?" className="flex flex-wrap items-center gap-2">
          {poll.voters.map((voter) => (
            <FilterChip
              key={voter.memberId}
              pressed={voterId === voter.memberId}
              onPressedChange={(pressed) => setVoterId(pressed ? voter.memberId : null)}
              memberColor={colorOf(voter.memberId)}
            >
              <span className="inline-flex items-center gap-1.5">
                {nameOf(voter.memberId)}
                {voter.voted && <Voted />}
              </span>
            </FilterChip>
          ))}
        </div>
      )}
      <ul className="space-y-2">
        {poll.options.map((option) => {
          const mine = voterId !== null && voterId === own && poll.myOptionId === option.id;
          return (
            <li key={option.id} className="space-y-1.5">
              <button
                type="button"
                aria-pressed={mine}
                aria-disabled={!voterId || saving}
                onClick={() => vote(option.id)}
                className={cn(
                  "flex min-h-(--touch-target) w-full items-center justify-between gap-3 rounded-md border px-4 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-60",
                  mine ? "border-primary bg-primary-light text-primary-text" : "border-input bg-background not-aria-disabled:hover:bg-secondary",
                )}
              >
                <span className="min-w-0 break-words">{option.label}</span>
                {mine && <Check className="h-4 w-4 shrink-0" aria-hidden />}
              </button>
              <AvoidanceFlagList flags={option.avoidanceFlags} />
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">
        {voterId
          ? voterId === own
            ? poll.myOptionId
              ? "You can change your vote until the poll ends."
              : "Tap your choice."
            : `${nameOf(voterId)}, tap your choice.`
          : viewer.onlySelf
            ? "This poll is for someone else."
            : "Tap your name, then your choice."}
      </p>
    </section>
  );
}

function Voted() {
  return (
    <>
      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="sr-only">has voted</span>
    </>
  );
}
