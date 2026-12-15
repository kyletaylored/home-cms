"use client";

import { useState } from "react";
import { ArrowUp, Gift, Banknote } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { PinPad } from "@/components/pin-pad";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/avatar-shared";
import { DEFAULT_MEMBER_COLOR, type MemberBalance } from "@home-cms/shared";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

interface MemberWithAvoidances {
  id: string;
  name: string;
  isKid: number | null;
  avatarColor: string | null;
  icon: string | null;
  userId: string | null;
}

export interface HistoryEntry {
  id: string;
  kind: "earned" | "redeemed" | "payout";
  memberId: string | null;
  description: string;
  amount: number;
  currency: string;
  at: string;
}

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

const HISTORY_ICON: Record<HistoryEntry["kind"], typeof ArrowUp> = {
  earned: ArrowUp,
  redeemed: Gift,
  payout: Banknote,
};

function formatDay(day: string): string {
  const date = new Date(`${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function formatAmount(entry: HistoryEntry): string {
  const value = entry.currency === "points" ? `${Math.abs(entry.amount)} pts` : `$${(Math.abs(entry.amount) / 100).toFixed(2)}`;
  return entry.amount < 0 ? `-${value}` : `+${value}`;
}

export function FamilyBalancesSection({
  members,
  canManage,
  balances,
  nextRewardCost,
  history,
}: {
  members: MemberWithAvoidances[];
  canManage: boolean;
  balances: MemberBalance[];
  nextRewardCost: number | null;
  history: HistoryEntry[];
}) {
  const refresh = useReliableRefresh(balances);
  const { toast } = useToast();
  const [payoutMemberId, setPayoutMemberId] = useState<string | null>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutPin, setPayoutPin] = useState("");
  const [saving, setSaving] = useState(false);

  const payoutMember = members.find((m) => m.id === payoutMemberId) ?? null;

  async function confirmPayout() {
    if (!payoutMemberId || !payoutAmount || !payoutPin) return;
    setSaving(true);
    const res = await fetch(`/api/family-members/${payoutMemberId}/payout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberId: payoutMemberId,
        currency: "currency",
        amount: -Math.round(Number(payoutAmount) * 100),
        note: payoutNote || undefined,
        pin: payoutPin,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Couldn't record payout", variant: "destructive" });
      return;
    }
    setPayoutMemberId(null);
    setPayoutAmount("");
    setPayoutNote("");
    setPayoutPin("");
    toast({ title: "Payout recorded" });
    refresh();
  }

  const groups = new Map<string, HistoryEntry[]>();
  for (const entry of history) {
    const day = entry.at.slice(0, 10) || "Unknown date";
    groups.set(day, [...(groups.get(day) ?? []), entry]);
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Current balances
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const balance = balanceFor(member.id, balances);
            const progressPct =
              nextRewardCost && nextRewardCost > 0 ? Math.min(100, (balance.points / nextRewardCost) * 100) : null;
            return (
              <div key={member.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-medium text-white"
                    style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                  >
                    {initials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{member.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.isKid ? "Kid" : "Parent"}</p>
                  </div>
                </div>
                <p className="text-base tabular-nums">
                  <span className="font-medium">{balance.points} pts</span>
                  <span className="text-muted-foreground"> · ${(balance.currencyCents / 100).toFixed(2)}</span>
                </p>
                {member.isKid === 1 && progressPct !== null && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {balance.points} / {nextRewardCost} pts to next reward
                    </p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progressPct}%` }} />
                    </div>
                  </div>
                )}
                {canManage && member.isKid === 1 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setPayoutMemberId(member.id);
                      setPayoutAmount("");
                      setPayoutNote("");
                      setPayoutPin("");
                    }}
                  >
                    <Banknote className="mr-2 h-4 w-4" />
                    Record payout
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Transaction history
        </h2>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {[...groups.entries()].map(([day, entries]) => (
            <div key={day}>
              <div className="bg-secondary px-4 py-2 text-xs font-medium text-muted-foreground">{formatDay(day)}</div>
              {entries.map((entry) => {
                const member = members.find((m) => m.id === entry.memberId);
                const Icon = HISTORY_ICON[entry.kind];
                return (
                  <div
                    key={entry.id}
                    className="flex min-h-12 items-center gap-4 border-t border-border px-4 py-3"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{entry.description}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {member && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                            aria-hidden
                          />
                        )}
                        {member?.name ?? "Unknown"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-base font-medium tabular-nums",
                        entry.amount < 0 ? "text-destructive" : "text-primary",
                      )}
                    >
                      {formatAmount(entry)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          {history.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">No activity yet. Completed chores and redemptions show up here.</p>
          )}
        </div>
      </section>

      <Dialog open={payoutMemberId !== null} onOpenChange={(open) => !open && setPayoutMemberId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record cash payout for {payoutMember?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Amount paid ($)
              <Input
                type="number"
                min={0}
                step="0.01"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Note (optional)
              <Input value={payoutNote} onChange={(e) => setPayoutNote(e.target.value)} />
            </label>
            <div className="flex justify-center">
              <PinPad value={payoutPin} onChange={setPayoutPin} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPayoutMemberId(null)}>
              Cancel
            </Button>
            <Button onClick={confirmPayout} disabled={saving || !payoutAmount || !payoutPin}>
              {saving ? "Recording..." : "Record payout"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
