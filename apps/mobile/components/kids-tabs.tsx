import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useChildLogin } from "@/lib/hooks/use-child-login";

type KidsTab = "browse" | "picks" | "chores" | "lists" | "rewards" | "polls";

/** The bar at the bottom of Kids Mode. */
export function KidsTabs({ current }: { current: KidsTab }) {
  const router = useRouter();
  // What is added to a list is in the name of whoever is signed in, so on a parent's login it isn't the child. And on
  // a shared tablet, a child could pick a sibling and see or spend their points, or vote for them.
  const ownLogin = useChildLogin((s) => s.member !== null);

  const tabs: { tab: KidsTab; label: string; open: () => void }[] = [
    { tab: "browse", label: "Browse", open: () => router.push("/kids/browse") },
    { tab: "picks", label: "My picks", open: () => router.push("/kids/picks") },
    { tab: "chores", label: "Chores", open: () => router.push("/kids/chores") },
  ];
  if (ownLogin) {
    tabs.push(
      { tab: "lists", label: "Lists", open: () => router.push("/kids/lists") },
      { tab: "rewards", label: "Rewards", open: () => router.push("/kids/rewards") },
      { tab: "polls", label: "Polls", open: () => router.push("/kids/polls") },
    );
  }

  return (
    <View className="flex-row border-t border-border bg-card">
      {tabs.map(({ tab, label, open }) => (
        <Pressable
          key={tab}
          onPress={tab === current ? undefined : open}
          className="flex-1 items-center justify-center py-4"
          style={{ minHeight: 56 }}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === current }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit // six tabs are a tight fit on a narrow phone
            className={tab === current ? "font-semibold text-primary-text" : "text-muted-foreground"}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
