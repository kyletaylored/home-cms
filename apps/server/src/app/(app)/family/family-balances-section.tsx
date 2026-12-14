"use client";

import { useState } from "react";
import { ArrowUp, Gift, Banknote } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { PinPad } from "@/components/pin-pad";
import { initials } from "@/lib/avatar-shared";
import type { MemberBalance } from "@home-cms/shared";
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

const HISTORY_ICON: Record<HistoryEntry["kind"], { Icon: typeof ArrowUp; bg: string; color: string }> = {
  earned: { Icon: ArrowUp, bg: "rgba(16,185,129,0.12)", color: "#059669" },
  redeemed: { Icon: Gift, bg: "rgba(249,115,22,0.12)", color: "#ea580c" },
  payout: { Icon: Banknote, bg: "rgba(99,102,241,0.12)", color: "#4f46e5" },
};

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
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Current balances
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const balance = balanceFor(member.id, balances);
            const progressPct =
              nextRewardCost && nextRewardCost > 0 ? Math.min(100, (balance.points / nextRewardCost) * 100) : null;
            return (
              <div key={member.id} className="space-y-3 rounded-2xl border border-border bg-card p-[18px]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: member.avatarColor ?? "#6366f1" }}
                  >
                    {initials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold">{member.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.isKid ? "Kid" : "Parent"}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Badge className="border-none bg-primary-light text-[15px] font-bold text-primary-text hover:bg-primary-light">
                    {balance.points} pts
                  </Badge>
                  <Badge className="border-none bg-secondary text-[15px] font-bold text-foreground hover:bg-secondary">
                    ${(balance.currencyCents / 100).toFixed(2)}
                  </Badge>
                </div>
                {member.isKid === 1 && progressPct !== null && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      {balance.points} / {nextRewardCost} pts to next reward
                    </p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
                    </div>
                  </div>
                )}
                {canManage && member.isKid === 1 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full bg-primary-light text-primary-text hover:bg-primary-light/80"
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
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Transaction history
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {[...groups.entries()].map(([day, entries]) => (
            <div key={day}>
              <div className="bg-secondary px-[18px] py-2 text-xs font-bold text-muted-foreground">{day}</div>
              {entries.map((entry) => {
                const member = members.find((m) => m.id === entry.memberId);
                const style = HISTORY_ICON[entry.kind];
                const Icon = style.Icon;
                return (
                  <div
                    key={entry.id}
                    className="flex min-h-12 items-center gap-3.5 border-t border-border px-[18px] py-3.5"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                      style={{ backgroundColor: style.bg }}
                    >
                      <Icon className="h-4 w-4" style={{ color: style.color }} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{entry.description}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {member && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: member.avatarColor ?? "#6366f1" }}
                            aria-hidden
                          />
                        )}
                        {member?.name ?? "Unknown"}
                      </p>
                    </div>
                    <span
                      className="text-[15px] font-bold"
                      style={{ color: entry.amount < 0 ? "#e11d48" : "#059669" }}
                    >
                      {formatAmount(entry)}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          {history.length === 0 && (
            <p className="px-[18px] py-6 text-sm text-muted-foreground">No activity yet.</p>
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
