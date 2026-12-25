"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { FamilyMembersSection } from "./family-members-section";
import { FamilyBalancesSection, type HistoryEntry } from "./family-balances-section";
import type { Avoidance, IngredientGroup, MemberBalance } from "@home-cms/shared";

interface MemberWithAvoidances {
  id: string;
  name: string;
  isKid: number | null;
  avatarColor: string | null;
  icon: string | null;
  avatarUrl: string | null;
  birthday: string | null;
  userId: string | null;
  avoidances: Avoidance[];
}

type Tab = "members" | "balances";

export function FamilyView({
  members,
  ingredientGroups,
  canManageLogins,
  canManage,
  balances,
  nextRewardCost,
  history,
}: {
  members: MemberWithAvoidances[];
  ingredientGroups: IngredientGroup[];
  canManageLogins: boolean;
  canManage: boolean;
  balances: MemberBalance[];
  nextRewardCost: number | null;
  history: HistoryEntry[];
}) {
  const [activeTab, setActiveTab] = useState<Tab>("members");

  return (
    <div className="space-y-6">
      <div className="flex w-fit gap-1 rounded-lg bg-secondary p-1">
        {(
          [
            ["members", "Members"],
            ["balances", "Balances & History"],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              "min-h-(--touch-target) rounded-md px-4 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-sm",
              activeTab === tab
                ? "bg-card font-medium shadow-sm"
                : "font-medium text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === "members" ? (
        <FamilyMembersSection
          members={members}
          ingredientGroups={ingredientGroups}
          canManage={canManage}
          canManageLogins={canManageLogins}
        />
      ) : (
        <FamilyBalancesSection
          members={members}
          canManage={canManage}
          balances={balances}
          nextRewardCost={nextRewardCost}
          history={history}
        />
      )}
    </div>
  );
}
