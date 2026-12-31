import { useState } from "react";
import { useRouter } from "expo-router";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import type { Poll } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { PlanWinnerSheet, type PollOption } from "@/components/plan-winner-sheet";
import { PollCard } from "@/components/poll-card";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { usePolls } from "@/lib/hooks/use-polls";

/** Says why ending or deleting failed, over the list, since the poll can be far down it. */
function explain(what: string, e: unknown) {
  const lost = e instanceof ApiOfflineError && e.reason !== "unreachable";
  Alert.alert(
    `The poll couldn't be ${what}`,
    lost ? "The server didn't answer, so it may still have worked. Check the poll before you try again." : "Try again later.",
  );
}

export default function PollsScreen() {
  const router = useRouter();
  const { loaded, error, refreshing, load, refresh, replace } = usePolls();
  const [planning, setPlanning] = useState<PollOption | null>(null);

  async function end(poll: Poll) {
    try {
      const res = await apiClient.post("/polls/{id}/close", { path: { id: poll.id } });
      if (res.error && res.error.code !== "NOT_FOUND") explain("ended", res.error);
    } catch (e) {
      explain("ended", e);
    }
    await load(); // ended polls move below the open ones
  }

  async function remove(poll: Poll) {
    try {
      const res = await apiClient.delete("/polls/{id}", { path: { id: poll.id } });
      if (res.error && res.error.code !== "NOT_FOUND") explain("deleted", res.error);
    } catch (e) {
      explain("deleted", e);
    }
    await load();
  }

  const askToEnd = (poll: Poll) =>
    Alert.alert("End this poll?", "Everyone sees the result, and nobody can vote any more.", [
      { text: "Cancel", style: "cancel" },
      { text: "End poll", onPress: () => void end(poll) },
    ]);
  const askToDelete = (poll: Poll) =>
    Alert.alert("Delete this poll?", "Its votes are deleted too. You can't undo this.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void remove(poll) },
    ]);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-3 p-4"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {loaded?.manager && (
        <Pressable
          onPress={() => router.push("/polls/new")}
          className="items-center justify-center rounded-md bg-primary"
          style={{ minHeight: 44 }}
          accessibilityRole="button"
        >
          <Text className="font-medium text-primary-foreground">New poll</Text>
        </Pressable>
      )}
      <ErrorMessage>{error}</ErrorMessage>
      {error && (
        <Pressable
          onPress={load}
          className="items-center justify-center rounded-md bg-secondary"
          style={{ minHeight: 44 }}
          accessibilityRole="button"
        >
          <Text className="font-medium text-foreground">Try again</Text>
        </Pressable>
      )}
      {!loaded && !error && <Text className="text-muted-foreground">Loading polls</Text>}
      {loaded?.polls.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          members={loaded.members}
          ownId={loaded.ownId}
          timeZone={loaded.timeZone}
          onChange={replace}
          onStale={load}
          winnerAction={
            loaded.manager
              ? (option) => (
                  <Pressable
                    onPress={() => setPlanning(option)}
                    className="items-center justify-center self-start rounded-md border border-input bg-card px-4"
                    style={{ minHeight: 44 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Plan it: ${option.label}`}
                  >
                    <Text className="font-medium text-foreground">Plan it</Text>
                  </Pressable>
                )
              : undefined
          }
          actions={
            loaded.manager && (
              <View className="flex-row gap-2">
                {poll.open && <Action label="End poll" poll={poll} onPress={askToEnd} />}
                <Action label="Delete" poll={poll} onPress={askToDelete} destructive />
              </View>
            )
          }
        />
      ))}
      {planning && (
        <PlanWinnerSheet option={planning} timeZone={loaded?.timeZone} onClose={() => setPlanning(null)} />
      )}
      {loaded?.polls.length === 0 && (
        <Text className="text-muted-foreground">
          {loaded.manager ? "No polls yet" : "No polls yet. A family manager can start one"}
        </Text>
      )}
    </ScrollView>
  );
}

function Action({
  label,
  poll,
  onPress,
  destructive = false,
}: {
  label: string;
  poll: Poll;
  onPress: (poll: Poll) => void;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={() => onPress(poll)}
      className="justify-center rounded-md border border-border px-4"
      style={{ minHeight: 44 }}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${poll.question}`}
    >
      <Text className={`font-medium ${destructive ? "text-destructive" : "text-foreground"}`}>{label}</Text>
    </Pressable>
  );
}
