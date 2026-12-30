import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/components/theme-provider";

export function ErrorMessage({ children }: { children: string | null }) {
  const { colors } = useTheme();
  if (!children) return null;
  return (
    <View
      accessible
      accessibilityLabel={children}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      className="flex-row items-center gap-2 rounded-md border border-destructive bg-card p-3"
    >
      <Ionicons name="alert-circle-outline" size={18} color={colors.destructive} />
      <Text className="flex-1 text-destructive">{children}</Text>
    </View>
  );
}
