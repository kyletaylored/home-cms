"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/avatar-shared";
import { formatPoints, formatCents } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import { DEFAULT_MEMBER_COLOR, type MemberBalance } from "@home-cms/shared";

// Distinct from family_balances (a flat per-member list) — this ranks by
// points descending, the gamified chore-completion metric. Reuses the same balances data already fetched via
// getBalance() for family_balances, just sorted differently.
export function LeaderboardWidget({
  members,
  balances,
}: {
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
  balances: MemberBalance[];
}) {
  const { currency } = useUnits();
  const ranked = members
    .flatMap((member) => {
      const balance = balances.find((b) => b.memberId === member.id);
      return balance ? [{ member, balance }] : []; // a child is only sent their own
    })
    .sort((a, b) => b.balance.points - a.balance.points);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Rewards leaderboard</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        <ul className="space-y-2">
          {ranked.map(({ member, balance }, i) => (
            <li key={member.id} className="flex items-center gap-2 text-sm">
              <span className="w-5 shrink-0 text-center text-sm tabular-nums text-muted-foreground">{i + 1}</span>
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
              >
                {initials(member.name)}
              </span>
              <span className="truncate flex-1">{member.name}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {formatPoints(balance.points)} pts · {formatCents(balance.currencyCents, currency)}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
