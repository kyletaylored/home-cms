import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { ErrorMessage } from "@/components/error-message";
import { KidsTabs } from "@/components/kids-tabs";
import { PollCard } from "@/components/poll-card";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { usePolls } from "@/lib/hooks/use-polls";

/** The family's polls, where a child with their own login votes for themselves. */
export default function KidsPollsScreen() {
  // Not whoever is signed in: on a parent's login, a link could open this page and a child would vote as the parent.
  const memberId = useChildLogin((s) => s.member?.id ?? null);
  const { loaded, error, refreshing, load, refresh, replace } = usePolls(memberId !== null);

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">Polls</Text>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-3 px-4 pb-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <ErrorMessage>{error}</ErrorMessage>
        {error && (
          <Pressable
            onPress={load}
            className="items-center justify-center rounded-md bg-secondary"
            style={{ minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="font-medium text-foreground">Try again</Text>
          </Pressable>
        )}
        {memberId && !loaded && !error && <Text className="text-muted-foreground">Loading polls</Text>}
        {memberId && loaded?.polls.map((poll) => (
          <PollCard
            key={poll.id}
            kids
            poll={poll}
            members={loaded.members}
            ownId={memberId}
            timeZone={loaded.timeZone}
            onChange={replace}
            onStale={load}
          />
        ))}
        {loaded?.polls.length === 0 && <Text className="text-muted-foreground">No polls yet. Ask a parent to start one</Text>}
      </ScrollView>
      <KidsTabs current="polls" />
    </View>
  );
}
