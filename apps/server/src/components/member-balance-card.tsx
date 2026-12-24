import { MemberAvatar } from "@/components/member-avatar";

/**
 * A family member's balance: avatar, name, Kid or Parent, points and cash, and for kids a progress bar
 * toward the next reward. An optional action (Record payout) goes in `children`.
 */
export function MemberBalanceCard({
  name,
  isKid,
  avatarColor,
  points,
  cash,
  nextRewardCost,
  children,
}: {
  name: string;
  isKid: boolean;
  avatarColor: string | null;
  points: number;
  /** Cash balance, already formatted. */
  cash: string;
  /** Cost in points of the nearest reward; omit when there is none. */
  nextRewardCost?: number | null;
  children?: React.ReactNode;
}) {
  const progressPct =
    nextRewardCost && nextRewardCost > 0 ? Math.min(100, (points / nextRewardCost) * 100) : null;
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <MemberAvatar name={name} avatarColor={avatarColor} className="text-sm" />
        <div className="min-w-0">
          <p className="truncate text-base font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{isKid ? "Kid" : "Parent"}</p>
        </div>
      </div>
      <p className="text-base tabular-nums">
        <span className="font-medium">{points} pts</span>
        <span className="text-muted-foreground"> · {cash}</span>
      </p>
      {isKid && progressPct !== null && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {points} / {nextRewardCost} pts to next reward
          </p>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${name}'s progress to the next reward`}
          >
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
