"use client";

import { useState } from "react";
import { Check, Home } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { initials } from "@/lib/avatar-shared";
import { cn } from "@/lib/utils";
import { formatCents, formatPoints } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import type { Chore, FamilyMember } from "@/lib/db/schema";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

interface ChoreItem {
  chore: Chore;
  assignmentId: string | null;
  memberId: string | null; // null = open "Anyone" pool
  recurrence: string;
  due: boolean;
  done: boolean;
}


function rewardLabel(chore: Chore, currency: string): string {
  const parts: string[] = [];
  if (chore.pointsValue != null) parts.push(`${formatPoints(chore.pointsValue)} pts`);
  if (chore.currencyValueCents != null) parts.push(formatCents(chore.currencyValueCents, currency));
  return parts.join(" · ");
}

function ChoreCard({
  item,
  color,
  celebrating,
  onTap,
}: {
  item: ChoreItem;
  color: string | null;
  celebrating: boolean;
  onTap: () => void;
}) {
  const { currency } = useUnits();
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={item.done}
      aria-pressed={item.done}
      className={cn(
        "flex min-h-24 w-full items-center gap-4 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:bg-secondary/60 disabled:cursor-default disabled:hover:bg-card",
        celebrating && "animate-chore-pop",
      )}
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-3xl">
        {item.done ? <Check className="h-5 w-5 text-primary" /> : (item.chore.icon ?? "🧹")}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "flex items-center gap-2 text-base font-medium",
            item.done && "text-muted-foreground line-through",
          )}
        >
          {color && (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden
            />
          )}
          <span className="truncate">{item.chore.name}</span>
        </p>
        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
          {rewardLabel(item.chore, currency)}
        </p>
      </div>
    </button>
  );
}

export function ChoresView({ items, members }: { items: ChoreItem[]; members: FamilyMember[] }) {
  const refresh = useReliableRefresh(items);
  const { toast } = useToast();
  const [pending, setPending] = useState<ChoreItem | null>(null); // "Anyone" chore awaiting a who-did-this pick
  const [saving, setSaving] = useState(false);
  const [celebratingKey, setCelebratingKey] = useState<string | null>(null);

  const dueItems = items.filter((i) => i.due && !i.done);
  const doneItems = items.filter((i) => i.due && i.done);

  const byMember = new Map<string, ChoreItem[]>();
  const openPool: ChoreItem[] = [];
  for (const item of dueItems) {
    if (item.memberId) {
      byMember.set(item.memberId, [...(byMember.get(item.memberId) ?? []), item]);
    } else {
      openPool.push(item);
    }
  }

  async function complete(item: ChoreItem, memberId: string) {
    const key = `${item.chore.id}-${item.memberId ?? "anyone"}`;
    setCelebratingKey(key);
    setSaving(true);
    const res = await fetch(`/api/chores/${item.chore.id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    setSaving(false);
    setPending(null);
    if (!res.ok) {
      setCelebratingKey(null);
      toast({ title: "Couldn't mark that chore done", variant: "destructive" });
      return;
    }
    setTimeout(() => {
      setCelebratingKey(null);
      refresh();
    }, 450);
  }

  function handleTap(item: ChoreItem) {
    if (item.memberId) {
      complete(item, item.memberId);
    } else {
      setPending(item); // ask who did it
    }
  }

  return (
    <div className="space-y-8">
      {members.map((member) => {
        const memberItems = byMember.get(member.id) ?? [];
        if (memberItems.length === 0) return null;
        return (
          <section key={member.id}>
            <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
              >
                {initials(member.name)}
              </span>
              <h2 className="text-base font-medium">{member.name}</h2>
              <span className="text-sm tabular-nums text-muted-foreground">{memberItems.length}</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {memberItems.map((item) => (
                <ChoreCard
                  key={`${item.chore.id}-${item.memberId}`}
                  item={item}
                  color={member.avatarColor ?? DEFAULT_MEMBER_COLOR}
                  celebrating={celebratingKey === `${item.chore.id}-${item.memberId}`}
                  onTap={() => handleTap(item)}
                />
              ))}
            </div>
          </section>
        );
      })}

      {openPool.length > 0 && (
        <section>
          <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            >
              <Home className="h-4 w-4" />
            </span>
            <h2 className="text-base font-medium">Anyone</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{openPool.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {openPool.map((item) => (
              <ChoreCard
                key={item.chore.id}
                item={item}
                color={null}
                celebrating={celebratingKey === `${item.chore.id}-anyone`}
                onTap={() => handleTap(item)}
              />
            ))}
          </div>
        </section>
      )}

      {doneItems.length > 0 && (
        <section>
          <div className="mb-4 flex items-center gap-3 border-b border-border pb-3">
            <h2 className="text-base font-medium">Done today</h2>
            <span className="text-sm tabular-nums text-muted-foreground">{doneItems.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {doneItems.map((item) => (
              <ChoreCard
                key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
                item={item}
                color={
                  item.memberId
                    ? (members.find((m) => m.id === item.memberId)?.avatarColor ?? DEFAULT_MEMBER_COLOR)
                    : null
                }
                celebrating={false}
                onTap={() => {}}
              />
            ))}
          </div>
        </section>
      )}

      {dueItems.length === 0 && doneItems.length === 0 && (
        <p className="text-sm text-muted-foreground">No chores due today</p>
      )}

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Who did &quot;{pending?.chore.name}&quot;?</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            {members.map((member) => (
              <Button
                key={member.id}
                variant="outline"
                disabled={saving}
                onClick={() => pending && complete(pending, member.id)}
                className="h-14"
              >
                {member.name}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
