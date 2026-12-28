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
import { EmptyState } from "@/components/empty-state";
import { PinPad } from "@/components/pin-pad";
import { MemberBalanceCard } from "@/components/member-balance-card";
import { MemberDot } from "@/components/member-dot";
import { currencySymbol, formatCents } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import { cn } from "@/lib/utils";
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

function formatAmount(entry: HistoryEntry, currency: string): string {
  const value = entry.currency === "points" ? `${Math.abs(entry.amount)} pts` : formatCents(Math.abs(entry.amount), currency);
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
  const { currency } = useUnits();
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {members.map((member) => {
            const balance = balanceFor(member.id, balances);
            return (
              <MemberBalanceCard
                key={member.id}
                name={member.name}
                isKid={member.isKid === 1}
                avatarColor={member.avatarColor}
                points={balance.points}
                cash={formatCents(balance.currencyCents, currency)}
                nextRewardCost={nextRewardCost}
              >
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
                    <Banknote className="h-4 w-4" />
                    Record payout
                  </Button>
                )}
              </MemberBalanceCard>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Transaction history
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="Completed chores and redemptions show up here"
          />
        ) : (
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
                            <MemberDot color={member.avatarColor ?? DEFAULT_MEMBER_COLOR} />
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
                        {formatAmount(entry, currency)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog open={payoutMemberId !== null} onOpenChange={(open) => !open && setPayoutMemberId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record cash payout for {payoutMember?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Amount paid ({currencySymbol(currency)})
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
