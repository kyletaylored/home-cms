"use client";

import { useState } from "react";
import { Plus, Power } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { REWARD_CURRENCIES, type RewardCurrency } from "@home-cms/shared";
import type { Reward } from "@/lib/db/schema";
import { formatCents, formatPoints, currencySymbol } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import { EmptyState } from "@/components/empty-state";
import { StarterPacksDialog } from "@/components/starter-packs-dialog";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";
import { IconPicker } from "@/components/ui/icon-picker";

const EMPTY_DRAFT = { name: "", description: "", icon: "", costType: "points" as RewardCurrency, cost: "" };

export function ManageRewardsSection({ rewards }: { rewards: Reward[] }) {
  const refresh = useReliableRefresh(rewards);
  const { toast } = useToast();
  const { currency } = useUnits();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  async function createReward() {
    const cost = draft.costType === "currency" ? Math.round(Number(draft.cost) * 100) : Number(draft.cost);
    if (!draft.name.trim() || !draft.cost.trim() || Number.isNaN(cost) || cost <= 0) {
      toast({ title: "Give the reward a name and a cost", variant: "destructive" });
      return;
    }
    setSaving(true);
    const res = await fetch("/api/rewards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: draft.name,
        description: draft.description || undefined,
        icon: draft.icon || undefined,
        costType: draft.costType,
        cost,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to create reward", variant: "destructive" });
      return;
    }
    setAdding(false);
    setDraft(EMPTY_DRAFT);
    refresh();
  }

  async function toggleActive(reward: Reward) {
    await fetch(`/api/rewards/${reward.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: reward.active ? 0 : 1 }),
    });
    refresh();
  }

  async function deleteReward(id: string) {
    await fetch(`/api/rewards/${id}`, { method: "DELETE" });
    refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <StarterPacksDialog kind="rewards" existingNames={rewards.map((r) => r.name)} onAdded={refresh} />
        <Button onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" />
          Add reward
        </Button>
      </div>

      {rewards.length === 0 && (
        <EmptyState
          variant="first-use"
          title="No rewards yet"
          description="Add a pack to start with a ready-made set, or add rewards one at a time"
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rewards.map((reward) => (
          <Card key={reward.id} className={reward.active ? undefined : "opacity-60"}>
            <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden>
                  {reward.icon ?? "🎁"}
                </span>
                <CardTitle className="text-base">{reward.name}</CardTitle>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleActive(reward)}>
                  <Power className="h-4 w-4" />
                  <span className="sr-only">{reward.active ? "Retire" : "Restore"} {reward.name}</span>
                </Button>
                <ConfirmDelete
                  className="h-8 w-8"
                  name={reward.name}
                  title={`Delete ${reward.name}`}
                  description="This removes the reward from the list. To keep it for later, retire it instead. Deleting can't be undone."
                  actionLabel="Delete reward"
                  onConfirm={() => deleteReward(reward.id)}
                />
              </div>
            </CardHeader>
            <CardContent>
              {reward.description && (
                <p className="mb-2 text-sm text-muted-foreground">{reward.description}</p>
              )}
              <Badge variant="outline">
                {reward.costType === "points" ? `${formatPoints(reward.cost)} pts` : formatCents(reward.cost, currency)}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add reward</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Name
              <Input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            </label>
            <label className="block text-sm">
              Description (optional)
              <Input
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Icon (optional)
              <IconPicker
                value={draft.icon || null}
                onChange={(icon) => setDraft((d) => ({ ...d, icon }))}
                placeholder="🎁"
              />
            </label>
            <div className="flex gap-3">
              <label className="block text-sm">
                Costs
                <Select
                  value={draft.costType}
                  onValueChange={(value) => setDraft((d) => ({ ...d, costType: value as RewardCurrency }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REWARD_CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c === "points" ? "Points" : "Cash"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="block text-sm">
                {draft.costType === "points" ? "Points" : "Amount"}
                {draft.costType === "points" ? (
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    placeholder="0"
                    value={draft.cost}
                    onChange={(e) => setDraft((d) => ({ ...d, cost: e.target.value }))}
                  />
                ) : (
                  <div className="relative mt-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {currencySymbol(currency)}
                    </span>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      placeholder="0.00"
                      className="pl-6"
                      value={draft.cost}
                      onChange={(e) => setDraft((d) => ({ ...d, cost: e.target.value }))}
                    />
                  </div>
                )}
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={createReward} disabled={saving}>
              {saving ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
