"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/avatar-shared";
import { formatPoints, formatCents } from "@/lib/format-currency";
import { useUnits } from "@/lib/units/units-context";
import { DEFAULT_MEMBER_COLOR, type MemberBalance } from "@home-cms/shared";

export function FamilyBalancesWidget({
  members,
  balances,
}: {
  members: Array<{ id: string; name: string; avatarColor: string | null }>;
  balances: MemberBalance[];
}) {
  const { currency } = useUnits();

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">Family balances</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-4">
          {members.map((member) => {
            const balance = balances.find((b) => b.memberId === member.id);
            return (
              <div key={member.id} className="flex items-center gap-2">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-medium text-white"
                  style={{ backgroundColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR }}
                >
                  {initials(member.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{member.name}</p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {formatPoints(balance?.points ?? 0)} pts · {formatCents(balance?.currencyCents ?? 0, currency)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <Link href="/rewards" className="mt-3 inline-block text-xs font-medium text-primary underline">
          Open rewards
        </Link>
      </CardContent>
    </Card>
  );
}
