import { memo } from "react";
import { View, Text } from "react-native";
import { complexityLevel, COMPLEXITY_LABELS } from "@home-cms/shared";

const LEVEL_CLASSES: Record<string, string> = {
  low: "bg-primary-light",
  medium: "bg-secondary border border-border",
  high: "bg-card border border-border",
};
const LEVEL_TEXT_CLASSES: Record<string, string> = {
  low: "text-primary-text",
  medium: "text-foreground",
  high: "text-foreground",
};

function ComplexityBadgeBase({ complexity }: { complexity: number }) {
  const level = complexityLevel(complexity);
  const label = COMPLEXITY_LABELS[complexity] ?? `Level ${complexity}`;

  return (
    <View
      className={`rounded-sm px-2 py-0.5 ${LEVEL_CLASSES[level]}`}
      accessibilityLabel={`Complexity: ${label}`}
    >
      <Text className={`text-xs font-medium ${LEVEL_TEXT_CLASSES[level]}`}>{label}</Text>
    </View>
  );
}

export const ComplexityBadge = memo(ComplexityBadgeBase);
