"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Gift, Banknote, PartyPopper, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { memberFill } from "@/components/member-fill";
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
import { initials } from "@/lib/avatar-shared";
import { cn } from "@/lib/utils";
import { formatCents, formatPoints, currencySymbol } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import type { Reward, FamilyMember } from "@/lib/db/schema";
import { DEFAULT_MEMBER_COLOR, type MemberBalance } from "@home-cms/shared";

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

function CelebrationOverlay({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-card">
      <PartyPopper className="h-12 w-12 animate-pop-in text-primary" />
      <p className="animate-pop-in text-2xl font-semibold">{label}</p>
    </div>
  );
}

export function RewardsView({
  rewards,
  members,
  balances,
  canManage,
}: {
  rewards: Reward[];
  members: Pick<FamilyMember, "id" | "name" | "avatarColor" | "isKid">[];
  balances: MemberBalance[];
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { currency } = useUnits();
  const [viewingMemberId, setViewingMemberId] = useState(members[0]?.id ?? "");
  const [redeeming, setRedeeming] = useState<Reward | null>(null);
  const [pin, setPin] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const [payoutMemberId, setPayoutMemberId] = useState<string | null>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutPin, setPayoutPin] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (celebrating) {
      const timer = setTimeout(() => {
        setCelebrating(false);
        setRedeeming(null);
        router.refresh();
      }, 2200);
      return () => clearTimeout(timer);
    }
  }, [celebrating, router]);

  async function confirmRedeem() {
    if (!redeeming || !viewingMemberId || !pin) return;
    setSaving(true);
    const res = await fetch(`/api/rewards/${redeeming.id}/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: viewingMemberId, pin }),
    });
    setSaving(false);
    setPin("");
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Couldn't redeem", variant: "destructive" });
      return;
    }
    setCelebrating(true);
  }

  async function confirmPayout() {
    const memberId = payoutMemberId;
    const balance = memberId ? balanceFor(memberId, balances) : null;
    if (!memberId || !balance || !payoutAmount || !payoutPin) return;
    setSaving(true);
    const res = await fetch(`/api/family-members/${memberId}/payout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        memberId,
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
    router.refresh();
  }

  const payoutMember = members.find((m) => m.id === payoutMemberId) ?? null;
  const viewingBalance = viewingMemberId ? balanceFor(viewingMemberId, balances) : null;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">
          Balances
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {members.map((member) => {
            const balance = balanceFor(member.id, balances);
            const selected = viewingMemberId === member.id;
            const fill = memberFill(member.avatarColor ?? DEFAULT_MEMBER_COLOR);
            return (
              <div
                key={member.id}
                className={cn(
                  "flex flex-col gap-3 rounded-lg p-4 text-left",
                  fill.className,
                  selected && "ring-2 ring-primary",
                )}
                style={fill.style}
              >
                <button
                  type="button"
                  onClick={() => setViewingMemberId(member.id)}
                  aria-pressed={selected}
                  className="flex w-full flex-col gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-semibold text-white"
                    style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                  >
                    {initials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold">{member.name}</p>
                    <p className="truncate text-xs">
                      {member.isKid ? "Kid" : "Parent"}
                    </p>
                  </div>
                </div>
                <p className="tabular-nums">
                  <span className="text-2xl font-bold">{formatPoints(balance.points)} pts</span>
                  <span className="text-sm">
                    {" · "}
                    {formatCents(balance.currencyCents, currency)}
                  </span>
                </p>
                </button>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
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
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">
          Reward catalog
        </h2>
        {rewards.length === 0 ? (
          <EmptyState
            variant={canManage ? "first-use" : "no-permission"}
            title="No rewards yet"
            description={
              canManage
                ? "Add rewards from Manage rewards so the family can redeem them"
                : "Ask a parent to add rewards"
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rewards.map((reward) => {
              const available = viewingBalance
                ? reward.costType === "points"
                  ? viewingBalance.points
                  : viewingBalance.currencyCents
                : 0;
              const affordable = available >= reward.cost;
              const progressPct = Math.min(100, (available / reward.cost) * 100);
              const costLabel = reward.costType === "points" ? `${formatPoints(reward.cost)} pts` : formatCents(reward.cost, currency);
              const availableLabel =
                reward.costType === "points" ? `${formatPoints(available)} pts` : formatCents(available, currency);

              return (
                <div key={reward.id} data-testid="reward-card" className="flex flex-col gap-3 rounded-lg bg-card p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-background text-2xl">
                      {reward.icon ?? "🎁"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-lg font-semibold">{reward.name}</p>
                      {reward.description && (
                        <p className="line-clamp-2 text-sm text-muted-foreground">{reward.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-muted-foreground">{availableLabel} / {costLabel}</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {affordable ? (
                      <p className="flex items-center gap-1 text-sm font-semibold text-primary-text">
                        <CheckCircle2 className="h-4 w-4" /> Ready to redeem
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {reward.costType === "points"
                          ? `${formatPoints(reward.cost - available)} more pts`
                          : `${formatCents(reward.cost - available, currency)} more`}{" "}
                        to go
                      </p>
                    )}
                  </div>

                  <Button
                    disabled={!affordable || !viewingMemberId}
                    className="w-full"
                    onClick={() => {
                      setRedeeming(reward);
                      setPin("");
                      setCelebrating(false);
                    }}
                  >
                    <Gift className="h-4 w-4" />
                    Redeem
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Dialog open={redeeming !== null} onOpenChange={(open) => !open && !celebrating && setRedeeming(null)}>
        <DialogContent className="p-8 sm:max-w-sm sm:rounded-lg">
          {celebrating ? (
            <CelebrationOverlay label="Redeemed" />
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-center">
                  Redeem {redeeming?.name} for {members.find((m) => m.id === viewingMemberId)?.name}
                </DialogTitle>
              </DialogHeader>
              <PinPad value={pin} onChange={setPin} />
              <DialogFooter className="mt-4">
                <Button variant="ghost" onClick={() => setRedeeming(null)}>
                  Cancel
                </Button>
                <Button onClick={confirmRedeem} disabled={saving || !pin}>
                  {saving ? "Redeeming..." : "Confirm"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={payoutMemberId !== null} onOpenChange={(open) => !open && setPayoutMemberId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record cash payout for {payoutMember?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Amount paid
              <div className="relative mt-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  {currencySymbol(currency)}
                </span>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  className="pl-6"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                />
              </div>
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
