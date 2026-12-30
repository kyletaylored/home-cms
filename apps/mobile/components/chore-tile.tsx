import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { memberTint, type ChoreBoardItem } from "@home-cms/shared";
import { useTheme } from "@/components/theme-provider";

/** One chore, filled with its owner's colour (`color`, or null when anyone can do it), with an empty box until it is done. */
export function ChoreTile({
  item,
  color,
  label,
  onPress,
  children,
}: {
  item: ChoreBoardItem;
  color: string | null;
  /** What a screen reader says, without the state. */
  label: string;
  onPress: () => void;
  /** Lines under the name. */
  children?: ReactNode;
}) {
  const { colors, mode } = useTheme();
  // Not together with bg-card: NativeWind lets a class with a theme colour win over `style`.
  const fill = color && !item.done ? memberTint(color, colors.card, mode) : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={item.done}
      accessibilityRole="button"
      accessibilityLabel={`${label}${item.done ? ", done" : ""}`}
      accessibilityState={{ disabled: item.done }}
      className={`flex-row items-center gap-3 rounded-lg p-4 active:opacity-80 ${item.done ? "border border-border" : fill ? "" : "bg-card"}`}
      style={{ minHeight: 80, ...(fill ? { backgroundColor: fill } : null) }}
    >
      <View className="h-12 w-12 items-center justify-center rounded-md bg-card">
        {item.chore.icon ? (
          <Text style={{ fontSize: 26 }}>{item.chore.icon}</Text>
        ) : (
          <Ionicons name="home-outline" size={24} color={colors.mutedForeground} />
        )}
      </View>
      <View className="flex-1">
        <Text className={`text-lg ${item.done ? "text-muted-foreground line-through" : "font-semibold text-foreground"}`}>{item.chore.name}</Text>
        {children}
      </View>
      <View className={`h-9 w-9 items-center justify-center rounded-md border-2 border-primary ${item.done ? "bg-primary" : "bg-card"}`}>
        {item.done && <Ionicons name="checkmark" size={24} color={colors.primaryForeground} />}
      </View>
    </Pressable>
  );
}
