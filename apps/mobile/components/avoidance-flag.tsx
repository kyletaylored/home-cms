import { memo } from "react";
import { View, Text } from "react-native";
import type { AvoidanceFlag } from "@home-cms/shared";

function AvoidanceFlagListBase({ flags, large = false }: { flags: AvoidanceFlag[]; /** For Kids Mode. */ large?: boolean }) {
  if (flags.length === 0) return null;

  return (
    <View className="flex-row flex-wrap gap-1">
      {flags.map((flag, index) => (
        <View
          key={`${flag.memberId}-${flag.avoidanceValue}-${index}`}
          className={`rounded-sm border px-2 py-0.5 ${
            flag.severity === "avoid" ? "border-destructive bg-card" : "border-border bg-secondary"
          }`}
          accessible
          accessibilityLabel={`${flag.memberName} ${flag.severity}s ${flag.avoidanceValue}`}
        >
          <Text
            className={`${large ? "text-base" : "text-xs"} ${flag.severity === "avoid" ? "text-destructive" : "text-foreground"}`}
          >
            {flag.memberName}: {flag.avoidanceValue}
          </Text>
        </View>
      ))}
    </View>
  );
}

export const AvoidanceFlagList = memo(AvoidanceFlagListBase);
