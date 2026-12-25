import { ScrollView, View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { THEME, type ShoppingItem } from "@home-cms/shared";
import { useApi } from "@/lib/hooks/use-api";
import { useShoppingChecks } from "@/lib/hooks/use-shopping-checks";
import { useTabletLayout } from "@/lib/hooks/use-tablet-layout";

function currentWeekStart(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() + diff);
  return monday.toISOString().slice(0, 10);
}

function ItemRow({ item, weekStart }: { item: ShoppingItem; weekStart: string }) {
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
        {checked && <Ionicons name="checkmark" size={14} color={THEME.light.primaryForeground} />}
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
  const weekStart = currentWeekStart();
  const { data: list } = useApi("/shopping-list", { query: { week_start: weekStart } });

  return (
    <ScrollView className="flex-1 bg-background">
      <View className={`gap-4 p-4 ${isTablet ? "flex-row" : ""}`}>
        <View className="flex-1 gap-1 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Need to buy ({list?.needToBuy.length ?? 0})</Text>
          {list?.needToBuy.map((item) => (
            <ItemRow key={item.name} item={item} weekStart={weekStart} />
          ))}
        </View>
        <View className="flex-1 gap-1 rounded-lg border border-border bg-card p-4">
          <Text className="font-medium text-foreground">Check pantry ({list?.checkPantry.length ?? 0})</Text>
          {list?.checkPantry.map((item) => (
            <ItemRow key={item.name} item={item} weekStart={weekStart} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
