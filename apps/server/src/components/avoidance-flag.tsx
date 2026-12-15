import type { AvoidanceFlag } from "@home-cms/shared";
import { cn } from "@/lib/utils";

export function AvoidanceFlagList({ flags }: { flags: AvoidanceFlag[] }) {
  if (flags.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-1">
      {flags.map((flag, index) => (
        <li
          key={`${flag.memberId}-${flag.avoidanceValue}-${index}`}
          className={cn(
            "rounded-md border px-2 py-0.5 text-xs",
            flag.severity === "avoid"
              ? "border-destructive/40 text-destructive"
              : "border-border text-muted-foreground",
          )}
          title={`${flag.memberName} ${flag.severity}s ${flag.avoidanceValue}`}
        >
          {flag.memberName}: {flag.severity} {flag.avoidanceValue}
        </li>
      ))}
    </ul>
  );
}
