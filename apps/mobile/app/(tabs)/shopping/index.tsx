import { ScrollView, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ShoppingItem } from "@home-cms/shared";
import { useTheme } from "@/components/theme-provider";
import { useApi } from "@/lib/hooks/use-api";
import { useShoppingChecks } from "@/lib/hooks/use-shopping-checks";
import { useHouseholdDates } from "@/lib/household-dates";
import { useTabletLayout } from "@/lib/hooks/use-tablet-layout";

function ItemRow({ item, weekStart }: { item: ShoppingItem; weekStart: string }) {
  const { colors } = useTheme();
  const checked = useShoppingChecks((s) => (s.weekStart === weekStart ? !!s.checked[item.name] : false));
  const toggle = useShoppingChecks((s) => s.toggle);

  return (
    <Pressable
      onPress={() => toggle(weekStart, item.name)}
      className="flex-row items-center gap-2 py-2"
      style={{ minHeight: 44 }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`Mark ${item.name} as picked up`}
    >
      <View
        className={`h-5 w-5 items-center justify-center rounded-sm border ${
          checked ? "border-primary bg-primary" : "border-input bg-card"
        }`}
      >
        {checked && <Ionicons name="checkmark" size={14} color={colors.primaryForeground} />}
      </View>
      <Text className={`flex-1 ${checked ? "text-muted-foreground line-through" : "text-foreground"}`}>
        {item.name} — {item.quantity}
      </Text>
      {item.ambiguous && (
        <View className="rounded-sm border border-border bg-secondary px-2 py-0.5">
          <Text className="text-xs text-foreground">Check amount</Text>
        </View>
      )}
    </Pressable>
  );
}

export default function ShoppingScreen() {
  const { isTablet } = useTabletLayout();
  const weekStart = useHouseholdDates()?.weekStart;
  const { data: list } = useApi("/shopping-list", weekStart ? { query: { week_start: weekStart } } : null);

  return (
    <ScrollView className="flex-1 bg-background">
      <View className={`gap-4 p-4 ${isTablet ? "flex-row" : ""}`}>
        <View className="flex-1 gap-1 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Need to buy ({list?.needToBuy.length ?? 0})</Text>
          {weekStart &&
            list?.needToBuy.map((item) => <ItemRow key={item.name} item={item} weekStart={weekStart} />)}
        </View>
        <View className="flex-1 gap-1 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Check pantry ({list?.checkPantry.length ?? 0})</Text>
          {weekStart &&
            list?.checkPantry.map((item) => <ItemRow key={item.name} item={item} weekStart={weekStart} />)}
        </View>
      </View>
    </ScrollView>
  );
}
