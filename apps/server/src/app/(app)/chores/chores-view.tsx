"use client";

import { useState } from "react";
import { Check, Home, Sparkles, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { initials } from "@/lib/avatar-shared";
import { hexToRgba, cn } from "@/lib/utils";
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

const ANYONE_COLOR = "#2d6a4f"; // primary green — the open pool has no member color

function rewardLabel(chore: Chore, currency: string): string {
  const parts: string[] = [];
  if (chore.pointsValue != null) parts.push(`${formatPoints(chore.pointsValue)} pts`);
  if (chore.currencyValueCents != null) parts.push(formatCents(chore.currencyValueCents, currency));
  return parts.join(" · ");
}

function ConfettiBurst() {
  const icons = [Sparkles, Star, Sparkles, Star, Sparkles];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
      {icons.map((Icon, i) => (
        <Icon
          key={i}
          className="absolute h-4 w-4 animate-float-up text-primary"
          style={{
            left: `${15 + i * 18}%`,
            top: "40%",
            animationDelay: `${i * 40}ms`,
          }}
        />
      ))}
    </div>
  );
}

function ChoreCard({
  item,
  color,
  celebrating,
  onTap,
}: {
  item: ChoreItem;
  color: string;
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
      style={{ borderLeftColor: color }}
      className={cn(
        "relative flex min-h-[100px] w-full items-center gap-3.5 rounded-[14px] border-y border-r border-l-[5px] border-border bg-card py-4 pl-3 pr-3.5 text-left shadow-sm transition-shadow hover:shadow-md disabled:cursor-default",
        item.done && "opacity-[0.52]",
        celebrating && "animate-chore-pop",
      )}
    >
      {celebrating && <ConfettiBurst />}
      <span
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] text-[28px]"
        style={{ backgroundColor: item.done ? undefined : hexToRgba(color, 0.13) }}
      >
        {item.done ? (
          <span className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-primary-light">
            <Check className="h-6 w-6 text-primary" />
          </span>
        ) : (
          (item.chore.icon ?? "🧹")
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[15px] font-semibold", item.done && "line-through")}>
          {item.chore.name}
        </p>
        <Badge className="mt-1 border-none bg-primary-light text-primary-text hover:bg-primary-light">
          {rewardLabel(item.chore, currency)}
        </Badge>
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
    }, 720);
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
            <div className="mb-3.5 flex items-center gap-2 border-b-2 border-secondary pb-2.5">
              <span
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: member.avatarColor ?? "#6366f1" }}
              >
                {initials(member.name)}
              </span>
              <h2 className="text-[15px] font-bold">{member.name}</h2>
              <Badge className="border-none bg-secondary text-foreground hover:bg-secondary">
                {memberItems.length}
              </Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {memberItems.map((item) => (
                <ChoreCard
                  key={`${item.chore.id}-${item.memberId}`}
                  item={item}
                  color={member.avatarColor ?? "#6366f1"}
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
          <div className="mb-3.5 flex items-center gap-2 border-b-2 border-secondary pb-2.5">
            <span
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: ANYONE_COLOR }}
            >
              <Home className="h-4 w-4" />
            </span>
            <h2 className="text-[15px] font-bold">Anyone</h2>
            <Badge className="border-none bg-secondary text-foreground hover:bg-secondary">
              {openPool.length}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {openPool.map((item) => (
              <ChoreCard
                key={item.chore.id}
                item={item}
                color={ANYONE_COLOR}
                celebrating={celebratingKey === `${item.chore.id}-anyone`}
                onTap={() => handleTap(item)}
              />
            ))}
          </div>
        </section>
      )}

      {doneItems.length > 0 && (
        <section>
          <div className="mb-3.5 flex items-center gap-2 border-b-2 border-secondary pb-2.5">
            <h2 className="text-[15px] font-bold">Done today</h2>
            <Badge className="border-none bg-secondary text-foreground hover:bg-secondary">
              {doneItems.length}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {doneItems.map((item) => (
              <ChoreCard
                key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
                item={item}
                color={
                  members.find((m) => m.id === item.memberId)?.avatarColor ?? ANYONE_COLOR
                }
                celebrating={false}
                onTap={() => {}}
              />
            ))}
          </div>
        </section>
      )}

      {dueItems.length === 0 && doneItems.length === 0 && (
        <p className="text-sm text-muted-foreground">Nothing due today.</p>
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
