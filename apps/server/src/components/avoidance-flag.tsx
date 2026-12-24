import type { AvoidanceFlag } from "@home-cms/shared";
import { cn } from "@/lib/utils";

export function AvoidanceFlagList({ flags }: { flags: AvoidanceFlag[] }) {
  if (flags.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-1">
      {flags.map((flag, index) => {
        const detail =
          flag.groupId && flag.matchedIngredientName
            ? `${flag.memberName} ${flag.severity}s ${flag.avoidanceValue} (${flag.matchedIngredientName})`
            : `${flag.memberName} ${flag.severity}s ${flag.avoidanceValue}`;
        return (
          <li
            key={`${flag.memberId}-${flag.groupId ?? flag.catalogId ?? flag.avoidanceValue}-${index}`}
            className={cn(
              "rounded-md border px-2 py-0.5 text-xs",
              flag.severity === "avoid"
                ? "border-destructive/40 text-destructive"
                : "border-border text-muted-foreground",
            )}
            title={detail}
          >
            {flag.memberName}: {flag.severity} {flag.avoidanceValue}
            {flag.unmatched ? " (needs review)" : ""}
          </li>
        );
      })}
    </ul>
  );
}
