import { useEffect, useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Recipe } from "@home-cms/shared";
import { KeyboardRoom } from "@/components/keyboard-room";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { ErrorMessage } from "@/components/error-message";
import { useTheme } from "@/components/theme-provider";
import { apiClient } from "@/lib/api/client";

/** Searches the recipes on a page of its own. `voters` are the people whose avoidances count. */
export function RecipePicker({
  chosen,
  voters,
  onPick,
  onClose,
}: {
  /** Recipes that aren't offered again. */
  chosen: string[];
  voters: string[];
  onPick: (recipe: Recipe) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<{ search: string; recipes: Recipe[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const res = await apiClient
        .get("/recipes", { query: { limit: "20", ...(search.trim() && { search: search.trim() }) } })
        .catch(() => null);
      if (!current) return;
      setFailed(!res?.data);
      setFound(res?.data ? { search: search.trim(), recipes: res.data.items } : null);
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search, attempt]);

  const shown = found?.recipes.filter((recipe) => !chosen.includes(recipe.id));
  const allChosen = found !== null && found.recipes.length > 0;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardRoom>
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-1 gap-3 p-4">
            <View className="flex-row items-center justify-between">
              <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
                Add a recipe
              </Text>
              <Pressable onPress={onClose} accessibilityRole="button" className="justify-center px-2" style={{ minHeight: 44 }}>
                <Text className="font-medium text-foreground">Cancel</Text>
              </Pressable>
            </View>
            <TextInput
              className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
              style={{ minHeight: 44 }}
              placeholderTextColor={colors.mutedForeground}
              placeholder="Search recipes"
              accessibilityLabel="Search recipes"
              autoCorrect={false}
              value={search}
              onChangeText={setSearch}
            />
            {failed && (
              <>
                <ErrorMessage>The recipes couldn't be loaded. Try again.</ErrorMessage>
                <Pressable
                  onPress={() => setAttempt((n) => n + 1)}
                  className="items-center justify-center rounded-md border border-input bg-card"
                  style={{ minHeight: 44 }}
                  accessibilityRole="button"
                >
                  <Text className="font-medium text-foreground">Try again</Text>
                </Pressable>
              </>
            )}
            <FlatList
              className="flex-1"
              contentContainerStyle={{ gap: 8, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
              data={shown ?? []}
              keyExtractor={(recipe) => recipe.id}
              ListEmptyComponent={
                failed ? undefined : (
                  <Text className="text-muted-foreground">
                    {!found || found.search !== search.trim()
                      ? "Loading recipes"
                      : allChosen
                        ? "Already a choice in this poll"
                        : found.search
                          ? `No recipes match "${found.search}"`
                          : "No recipes to add"}
                  </Text>
                )
              }
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => onPick(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${item.name}`}
                  className="justify-center gap-1.5 rounded-lg bg-card px-4 py-3 active:opacity-80"
                  style={{ minHeight: 56 }}
                >
                  <Text className="text-base font-semibold text-foreground">{item.name}</Text>
                  <AvoidanceFlagList flags={(item.avoidanceFlags ?? []).filter((flag) => voters.includes(flag.memberId))} />
                </Pressable>
              )}
            />
          </View>
        </SafeAreaView>
      </KeyboardRoom>
    </Modal>
  );
}
