import { useState } from "react";
import { ScrollView, View, Text, Pressable, Modal, TextInput } from "react-native";
import { useLocalSearchParams } from "expo-router";
import Markdown from "react-native-markdown-display";
import { NEED_TO_BUY_CATEGORIES } from "@home-cms/shared";
import { ComplexityBadge } from "@/components/complexity-badge";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import { useApi } from "@/lib/hooks/use-api";
import { apiClient, ApiOfflineError } from "@/lib/api/client";

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: recipe, offline, refetch } = useApi("/recipes/{id}", id ? { path: { id } } : null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [ratedBy, setRatedBy] = useState("");

  if (!recipe) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text>Loading...</Text>
      </View>
    );
  }

  const needToBuy = recipe.ingredients.filter((i) => NEED_TO_BUY_CATEGORIES.includes(i.category as never));
  const probablyHave = recipe.ingredients.filter((i) => !NEED_TO_BUY_CATEGORIES.includes(i.category as never));

  async function submitRating() {
    try {
      await apiClient.post("/recipes/{id}/ratings", {
        path: { id },
        body: { rating, ratedBy: ratedBy || "family", cookedOn: new Date().toISOString().slice(0, 10) },
      });
      await refetch();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setRatingOpen(false);
    }
  }

  return (
    <ScrollView>
      <View className="gap-4 p-4">
        <Text className="text-2xl font-bold">{recipe.name}</Text>
        {recipe.description && <Text className="text-gray-500">{recipe.description}</Text>}
        <View className="flex-row flex-wrap items-center gap-2">
          {recipe.complexity !== null && <ComplexityBadge complexity={recipe.complexity} />}
          <Text className="text-sm text-gray-500">
            Prep {recipe.prepMinutes}min · Cook {recipe.cookMinutes}min
          </Text>
        </View>
        <AvoidanceFlagList flags={recipe.avoidanceFlags ?? []} />

        <View className="gap-1">
          <Text className="font-semibold">Need to buy</Text>
          {needToBuy.map((i) => (
            <Text key={i.id} className="text-sm">
              • {i.name} {i.quantity ? `— ${i.quantity}` : ""}
            </Text>
          ))}
        </View>
        <View className="gap-1">
          <Text className="font-semibold">Probably have</Text>
          {probablyHave.map((i) => (
            <Text key={i.id} className="text-sm">
              • {i.name} {i.quantity ? `— ${i.quantity}` : ""}
            </Text>
          ))}
        </View>

        {recipe.instructions && <Markdown>{recipe.instructions}</Markdown>}

        <Pressable
          onPress={() => setRatingOpen(true)}
          disabled={offline}
          className="items-center rounded-md bg-primary py-3 disabled:opacity-50"
        >
          <Text className="font-semibold text-white">Rate this meal</Text>
        </Pressable>
      </View>

      <Modal visible={ratingOpen} animationType="slide" transparent onRequestClose={() => setRatingOpen(false)}>
        <View className="flex-1 justify-end bg-black/30">
          <View className="gap-3 rounded-t-xl bg-white p-4">
            <Text className="font-semibold">Rate {recipe.name}</Text>
            <View className="flex-row gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setRating(n)}
                  className={`rounded-md border px-3 py-1.5 ${rating === n ? "bg-primary" : "border-gray-300"}`}
                >
                  <Text className={rating === n ? "text-white" : ""}>{n}★</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              className="rounded-md border border-gray-300 px-3 py-2"
              placeholder="Rated by"
              value={ratedBy}
              onChangeText={setRatedBy}
            />
            <Pressable onPress={submitRating} className="items-center rounded-md bg-primary py-3">
              <Text className="font-semibold text-white">Submit</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
