import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { ErrorMessage } from "@/components/error-message";
import { useNotifications, type NotificationItem } from "@/lib/hooks/use-notifications";

/** Where a notification leads in this app. The server gives the web app's address; not every page exists here. */
const SCREENS = {
  "/chores": "/(tabs)/chores",
  "/rewards": "/(tabs)/rewards",
  "/planner": "/(tabs)/planner",
} as const;
const screenFor = (link: string | null) => SCREENS[link as keyof typeof SCREENS] as (typeof SCREENS)[keyof typeof SCREENS] | undefined;

/** "5 min ago", "3 hr ago", then the date. */
function timeAgo(time: string, now = Date.now()): string {
  // Older servers send UTC as "2026-07-15 09:00:00", which would be read as this phone's own time.
  const iso = time.includes("T") ? time : `${time.replace(" ", "T")}Z`;
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { items, error, load, markRead, markAllRead } = useNotifications();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function open(item: NotificationItem) {
    if (!item.readAt) markRead(item.id);
    const screen = screenFor(item.linkHref);
    // Back to the tabs that are already open. `navigate` would open them a second time, on top.
    if (screen) router.dismissTo(screen);
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-3 p-4"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <ErrorMessage>{error}</ErrorMessage>
      {error && <OutlineButton label="Try again" onPress={load} />}
      {!items && !error && <Text className="text-muted-foreground">Loading notifications</Text>}
      {items?.length === 0 && <Text className="text-muted-foreground">You're all caught up</Text>}
      {items?.some((item) => !item.readAt) && <OutlineButton label="Mark all read" onPress={markAllRead} />}
      {items && items.length > 0 && (
        <View className="overflow-hidden rounded-lg bg-card">
          {items.map((item, index) => (
            <Pressable
              key={item.id}
              onPress={() => open(item)}
              className={`flex-row gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
              style={{ minHeight: 56 }}
              accessibilityRole="button"
              accessibilityLabel={[item.readAt ? null : "Unread", item.title, item.body].filter(Boolean).join(". ")}
            >
              <View className={`mt-2 h-2 w-2 rounded-full ${item.readAt ? "" : "bg-primary"}`} />
              <View className="flex-1 justify-center">
                <Text className={item.readAt ? "text-muted-foreground" : "font-medium text-foreground"}>{item.title}</Text>
                {item.body && <Text className="text-sm text-muted-foreground">{item.body}</Text>}
                {item.createdAt && <Text className="text-sm text-muted-foreground">{timeAgo(item.createdAt)}</Text>}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function OutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="items-center justify-center self-start rounded-md border border-input bg-card px-4"
      style={{ minHeight: 44 }}
      accessibilityRole="button"
    >
      <Text className="font-medium text-foreground">{label}</Text>
    </Pressable>
  );
}
