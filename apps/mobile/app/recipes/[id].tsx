import { useState } from "react";
import { ScrollView, View, Text, Pressable, Modal, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import Markdown from "react-native-markdown-display";
import { NEED_TO_BUY_CATEGORIES } from "@home-cms/shared";
import { KeyboardRoom } from "@/components/keyboard-room";
import { useTheme } from "@/components/theme-provider";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { useApi } from "@/lib/hooks/use-api";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { getHouseholdDates } from "@/lib/household-dates";

export default function RecipeDetailScreen() {
  const { colors } = useTheme();
  const codeStyle = { backgroundColor: colors.secondary, borderColor: colors.border };
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe, offline, refetch } = useApi("/recipes/{id}", id ? { path: { id } } : null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [ratedBy, setRatedBy] = useState("");

  if (!recipe) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Text className="text-muted-foreground">Loading</Text>
      </View>
    );
  }

  const needToBuy = recipe.ingredients.filter((i) => NEED_TO_BUY_CATEGORIES.includes(i.category as never));
  const probablyHave = recipe.ingredients.filter((i) => !NEED_TO_BUY_CATEGORIES.includes(i.category as never));

  async function submitRating() {
    try {
      const { today } = await getHouseholdDates();
      await apiClient.post("/recipes/{id}/ratings", {
        path: { id },
        body: { rating, ratedBy: ratedBy || "family", cookedOn: today },
      });
      await refetch();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setRatingOpen(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic">
      <View className="gap-4 p-4">
        <Text className="text-2xl font-bold text-foreground">{recipe.name}</Text>
        {recipe.description && <Text className="text-muted-foreground">{recipe.description}</Text>}
        <View className="flex-row flex-wrap items-center gap-2">
          {recipe.complexity !== null && <ComplexityBadge complexity={recipe.complexity} />}
          <Text className="text-sm text-muted-foreground">
            Prep {recipe.prepMinutes}min · Cook {recipe.cookMinutes}min
          </Text>
        </View>
        <AvoidanceFlagList flags={recipe.avoidanceFlags ?? []} />

        <View className="gap-1">
          <Text className="font-medium text-foreground">Need to buy</Text>
          {needToBuy.map((i) => (
            <Text key={i.id} className="text-sm text-foreground">
              • {i.name} {i.quantity ? `— ${i.quantity}` : ""}
            </Text>
          ))}
        </View>
        <View className="gap-1">
          <Text className="font-medium text-foreground">Probably have</Text>
          {probablyHave.map((i) => (
            <Text key={i.id} className="text-sm text-foreground">
              • {i.name} {i.quantity ? `— ${i.quantity}` : ""}
            </Text>
          ))}
        </View>

        {recipe.instructions && (
          <Markdown
            style={{
              body: { color: colors.foreground },
              link: { color: colors.primaryText },
              blocklink: { borderColor: colors.border },
              hr: { backgroundColor: colors.border },
              blockquote: { backgroundColor: colors.secondary, borderColor: colors.border },
              code_inline: codeStyle,
              code_block: codeStyle,
              fence: codeStyle,
              table: { borderColor: colors.border },
              tr: { borderColor: colors.border },
            }}
          >
            {recipe.instructions}
          </Markdown>
        )}

        <Pressable
          onPress={() => setRatingOpen(true)}
          disabled={offline}
          className="items-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-medium text-primary-foreground">Rate this meal</Text>
        </Pressable>
      </View>

      <Modal
        visible={ratingOpen}
        animationType="slide"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setRatingOpen(false)}
      >
        <KeyboardRoom>
          <View className="flex-1 justify-end bg-scrim">
            <SafeAreaView edges={["bottom"]} className="rounded-t-lg border-t border-border bg-card">
              <View className="gap-3 p-4">
                <Text className="font-medium text-foreground">Rate {recipe.name}</Text>
                <View className="flex-row gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => setRating(n)}
                      className={`rounded-md border px-3 py-1.5 ${
                        rating === n ? "border-primary bg-primary" : "border-border bg-card"
                      }`}
                    >
                      <Text className={rating === n ? "font-medium text-primary-foreground" : "text-foreground"}>{n}★</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
                  placeholderTextColor={colors.mutedForeground}
                  placeholder="Rated by"
                  value={ratedBy}
                  onChangeText={setRatedBy}
                />
                <Pressable onPress={submitRating} className="items-center rounded-md bg-primary py-3">
                  <Text className="font-medium text-primary-foreground">Submit</Text>
                </Pressable>
              </View>
            </SafeAreaView>
          </View>
        </KeyboardRoom>
      </Modal>
    </ScrollView>
  );
}
