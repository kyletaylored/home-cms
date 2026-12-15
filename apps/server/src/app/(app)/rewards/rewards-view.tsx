"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings, Gift, Banknote, PartyPopper, CheckCircle2 } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { formatCents, formatPoints, currencySymbol } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import type { Reward, FamilyMember } from "@/lib/db/schema";
import type { MemberBalance } from "@home-cms/shared";

function balanceFor(memberId: string, balances: MemberBalance[]): MemberBalance {
  return balances.find((b) => b.memberId === memberId) ?? { memberId, points: 0, currencyCents: 0 };
}

function CelebrationOverlay({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-[22px] bg-card">
      <PartyPopper className="h-16 w-16 animate-pop-in text-primary" />
      <p className="animate-pop-in text-2xl font-bold">{label}</p>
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
  members: FamilyMember[];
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
      {canManage && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" asChild>
            <Link href="/rewards/manage">
              <Settings className="mr-2 h-4 w-4" />
              Manage rewards
            </Link>
          </Button>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Balances
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {members.map((member) => {
            const balance = balanceFor(member.id, balances);
            const selected = viewingMemberId === member.id;
            return (
              <div
                key={member.id}
                style={
                  selected
                    ? { borderColor: member.avatarColor ?? "#6366f1", boxShadow: `0 0 0 3px ${member.avatarColor ?? "#6366f1"}22` }
                    : undefined
                }
                className={cn(
                  "flex min-w-[170px] flex-col gap-2 rounded-[14px] border bg-card p-3.5 text-left",
                  !selected && "border-border",
                )}
              >
                <button
                  type="button"
                  onClick={() => setViewingMemberId(member.id)}
                  aria-pressed={selected}
                  className="flex w-full flex-col gap-2 text-left"
                >
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: member.avatarColor ?? "#6366f1" }}
                  >
                    {initials(member.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{member.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.isKid ? "Kid" : "Parent"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Badge className="border-none bg-primary-light text-primary-text hover:bg-primary-light">
                    {formatPoints(balance.points)} pts
                  </Badge>
                  <Badge className="border-none bg-secondary text-foreground hover:bg-secondary">
                    {formatCents(balance.currencyCents, currency)}
                  </Badge>
                </div>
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
          Reward Catalog
        </h2>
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
              <div key={reward.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-[18px]">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-2xl">
                    {reward.icon ?? "🎁"}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold">{reward.name}</p>
                    {reward.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">{reward.description}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="text-muted-foreground">{availableLabel} / {costLabel}</span>
                  </div>
                  <div className="h-[7px] w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {affordable ? (
                    <p className="flex items-center gap-1 text-[13px] font-medium text-primary">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ready to redeem
                    </p>
                  ) : (
                    <p className="text-[13px] text-muted-foreground">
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
                  <Gift className="mr-2 h-4 w-4" />
                  Redeem
                </Button>
              </div>
            );
          })}
          {rewards.length === 0 && <p className="text-sm text-muted-foreground">No rewards yet.</p>}
        </div>
      </section>

      <Dialog open={redeeming !== null} onOpenChange={(open) => !open && !celebrating && setRedeeming(null)}>
        <DialogContent className="relative w-[340px] rounded-[22px] p-[30px]">
          {celebrating ? (
            <CelebrationOverlay label="Redeemed!" />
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
