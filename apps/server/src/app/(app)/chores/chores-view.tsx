"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/components/ui/use-toast";
import { DEFAULT_MEMBER_COLOR, type ChoreRotationMode } from "@home-cms/shared";
import { ChoreCard as ChoreCardView, ChoreGroupHeader } from "@/components/chore-card";
import { EmptyState } from "@/components/empty-state";
import { formatCents, formatPoints } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import type { Chore } from "@/lib/db/schema";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

export interface ChoreMember {
  id: string;
  name: string;
  avatarColor: string | null;
  /** Has their own login, so only they or a manager can undo what they did. */
  hasLogin: boolean;
}

interface ChoreItem {
  chore: Chore;
  assignmentId: string | null;
  memberId: string | null; // null = open "Anyone" pool
  recurrence: string;
  due: boolean;
  done: boolean;
  completionId?: string | null;
  completedByMemberId?: string | null;
  rotationMode?: ChoreRotationMode;
  currentTurnMemberId?: string | null;
  rotationMembers?: string[];
}

function rotationMetaLabel(item: ChoreItem, members: ChoreMember[]): string | null {
  if (!item.rotationMode || item.rotationMode === "none") return null;
  const order = item.rotationMembers ?? [];
  if (order.length < 2 || !item.currentTurnMemberId) return null;
  const currentIdx = order.indexOf(item.currentTurnMemberId);
  if (currentIdx === -1) return "Taking turns";
  const nextMemberId = order[(currentIdx + 1) % order.length];
  const nextName = members.find((m) => m.id === nextMemberId)?.name;
  return nextName ? `Taking turns · Next: ${nextName}` : "Taking turns";
}


function rewardLabel(chore: Chore, currency: string): string {
  const parts: string[] = [];
  if (chore.pointsValue != null) parts.push(`${formatPoints(chore.pointsValue)} pts`);
  if (chore.currencyValueCents != null) parts.push(formatCents(chore.currencyValueCents, currency));
  return parts.join(" · ");
}

function ChoreCard({
  item,
  meta,
  color,
  celebrating,
  onTap,
  onUndo,
  undoing = false,
  onSkipTurn,
  skipping = false,
}: {
  item: ChoreItem;
  meta?: string | null;
  color: string | null;
  celebrating: boolean;
  onTap: () => void;
  onUndo?: () => void;
  undoing?: boolean;
  onSkipTurn?: () => void;
  skipping?: boolean;
}) {
  const { currency } = useUnits();
  return (
    <ChoreCardView
      name={item.chore.name}
      icon={item.chore.icon}
      reward={rewardLabel(item.chore, currency)}
      meta={meta}
      color={color}
      done={item.done}
      celebrating={celebrating}
      onTap={onTap}
      onUndo={onUndo}
      undoing={undoing}
      onSkipTurn={onSkipTurn}
      skipping={skipping}
    />
  );
}

export function ChoresView({
  items,
  members,
  currentMemberId = null,
  canManage = false,
  ownOnly = false,
}: {
  items: ChoreItem[];
  members: ChoreMember[];
  currentMemberId?: string | null;
  canManage?: boolean;
  /** A child's login: everything they tick is theirs, and they undo only that. */
  ownOnly?: boolean;
}) {
  const refresh = useReliableRefresh(items);
  const { toast } = useToast();
  const [pending, setPending] = useState<ChoreItem | null>(null); // "Anyone" chore awaiting a who-did-this pick
  const [saving, setSaving] = useState(false);
  const [celebratingKey, setCelebratingKey] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [skippingChoreId, setSkippingChoreId] = useState<string | null>(null);
  const celebrateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    };
  }, []);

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

  function canUndoItem(item: ChoreItem): boolean {
    if (!item.completionId) return false;
    if (canManage) return true;
    if (!item.completedByMemberId) return false;
    if (item.completedByMemberId === currentMemberId) return true;
    if (ownOnly) return false;
    const owner = members.find((m) => m.id === item.completedByMemberId);
    return owner ? !owner.hasLogin : false;
  }

  async function undoCompletion(choreId: string, completionId: string, choreName: string) {
    const cancelledRefresh = celebrateTimerRef.current !== null;
    if (celebrateTimerRef.current) {
      clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = null;
      setCelebratingKey(null);
    }
    setUndoingId(completionId);
    try {
      const res = await fetch(`/api/chores/${choreId}/completions/${completionId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        if (res.status === 404) {
          toast({ title: "Already undone", variant: "info" });
          refresh();
          return;
        }
        if (res.status === 403) {
          toast({ title: "You don't have permission to undo that chore", variant: "destructive" });
        } else {
          toast({ title: "Couldn't undo that chore", variant: "destructive" });
        }
        if (cancelledRefresh) refresh();
        return;
      }
      toast({ title: `Undid "${choreName}"`, variant: "info" });
      refresh();
    } catch {
      toast({ title: "Couldn't undo that chore", variant: "destructive" });
      if (cancelledRefresh) refresh();
    } finally {
      setUndoingId(null);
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
    const json = (await res.json().catch(() => null)) as { data?: { id?: string } | null } | null;
    setSaving(false);
    setPending(null);
    if (!res.ok) {
      setCelebratingKey(null);
      toast({ title: "Couldn't mark that chore done", variant: "destructive" });
      refresh(); // it may be done already, on another device
      return;
    }
    const completionId = json?.data?.id;
    const memberName = members.find((m) => m.id === memberId)?.name;
    toast({
      title: `Marked "${item.chore.name}" done`,
      description: memberName ? `For ${memberName}` : undefined,
      variant: "success",
      action: completionId ? (
        <ToastAction
          altText={`Undo ${item.chore.name}`}
          onClick={() => void undoCompletion(item.chore.id, completionId, item.chore.name)}
        >
          Undo
        </ToastAction>
      ) : undefined,
    });
    if (celebrateTimerRef.current) clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = setTimeout(() => {
      celebrateTimerRef.current = null;
      setCelebratingKey(null);
      refresh();
    }, 450);
  }

  async function skipTurn(item: ChoreItem) {
    setSkippingChoreId(item.chore.id);
    try {
      const res = await fetch(`/api/chores/${item.chore.id}/skip-turn`, { method: "POST" });
      if (!res.ok) {
        toast({ title: "Couldn't skip that turn", variant: "destructive" });
        return;
      }
      const json = (await res.json().catch(() => null)) as {
        data?: { currentTurnMemberId?: string | null } | null;
      } | null;
      const nextName = json?.data?.currentTurnMemberId
        ? members.find((m) => m.id === json.data?.currentTurnMemberId)?.name
        : null;
      toast({
        title: `Skipped turn for "${item.chore.name}"`,
        description: nextName ? `Now ${nextName}'s turn` : undefined,
        variant: "info",
      });
      refresh();
    } catch {
      toast({ title: "Couldn't skip that turn", variant: "destructive" });
    } finally {
      setSkippingChoreId(null);
    }
  }

  function isRotating(item: ChoreItem): boolean {
    return (
      Boolean(item.rotationMode) &&
      item.rotationMode !== "none" &&
      (item.rotationMembers?.length ?? 0) >= 2
    );
  }

  function handleTap(item: ChoreItem) {
    if (item.memberId) {
      complete(item, item.memberId);
    } else if (ownOnly && currentMemberId) {
      complete(item, currentMemberId);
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
            <ChoreGroupHeader
              title={member.name}
              count={memberItems.length}
              avatarColor={member.avatarColor ?? DEFAULT_MEMBER_COLOR}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {memberItems.map((item) => (
                <ChoreCard
                  key={`${item.chore.id}-${item.memberId}`}
                  item={item}
                  meta={rotationMetaLabel(item, members)}
                  color={member.avatarColor ?? DEFAULT_MEMBER_COLOR}
                  celebrating={celebratingKey === `${item.chore.id}-${item.memberId}`}
                  onTap={() => handleTap(item)}
                  onSkipTurn={canManage && isRotating(item) ? () => void skipTurn(item) : undefined}
                  skipping={skippingChoreId === item.chore.id}
                />
              ))}
            </div>
          </section>
        );
      })}

      {openPool.length > 0 && (
        <section>
          <ChoreGroupHeader title="Anyone" count={openPool.length} anyone />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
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
          <ChoreGroupHeader title="Done today" count={doneItems.length} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {doneItems.map((item) => (
              <ChoreCard
                key={`${item.chore.id}-${item.memberId ?? "anyone"}`}
                item={item}
                meta={rotationMetaLabel(item, members)}
                color={
                  item.memberId
                    ? (members.find((m) => m.id === item.memberId)?.avatarColor ?? DEFAULT_MEMBER_COLOR)
                    : null
                }
                celebrating={false}
                onTap={() => {}}
                onUndo={
                  canUndoItem(item) && item.completionId
                    ? () => void undoCompletion(item.chore.id, item.completionId!, item.chore.name)
                    : undefined
                }
                undoing={item.completionId != null && undoingId === item.completionId}
              />
            ))}
          </div>
        </section>
      )}

      {dueItems.length === 0 && doneItems.length === 0 && (
        <EmptyState title="No chores due today" description="Chores show up here on the days they are due." />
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
