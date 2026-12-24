import { useEffect, useState } from "react";
import { ScrollView, RefreshControl, View, Text, Pressable, Modal } from "react-native";
import { useRouter } from "expo-router";
import type { Recipe, KidsPickWithRecipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { useApi } from "@/lib/hooks/use-api";
import { useTabletLayout } from "@/lib/hooks/use-tablet-layout";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { cachePlan, getCachedPlan } from "@/lib/cache/local-cache";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function currentWeekStart(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() + diff);
  monday.setUTCHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

export default function PlannerScreen() {
  const router = useRouter();
  const { isTablet } = useTabletLayout();
  const [weekStart] = useState(currentWeekStart());
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [busy, setBusy] = useState(false);
  const [kidPicks, setKidPicks] = useState<KidsPickWithRecipe[]>([]);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [addToPlanPick, setAddToPlanPick] = useState<KidsPickWithRecipe | null>(null);

  useEffect(() => {
    (async () => {
      const res = await apiClient.get("/kids-picks", { query: { week_start: weekStart } });
      setKidPicks(res.data ?? []);
    })();
  }, [weekStart]);

  const { data: plan, loading, offline, cacheAgeMs, refetch } = useApi(
    "/meal-plans",
    { query: { week_start: weekStart } },
    {
      cacheKey: `plan:${weekStart}`,
      saveToCache: (data) => cachePlan(weekStart, data),
      loadFromCache: () => getCachedPlan(weekStart),
    },
  );

  async function openPicker(day: number) {
    setPickerDay(day);
    const res = await apiClient.get("/recipes", { query: { limit: "50" } });
    setRecipes(res.data?.items ?? []);
  }

  async function assignRecipe(recipeId: string) {
    if (pickerDay === null || !plan) return;
    try {
      await apiClient.post("/meal-plans/{planId}/entries", {
        path: { planId: plan.id },
        body: { entryKind: "recipe", recipeId, dayOfWeek: pickerDay, mealSlot: "dinner" },
      });
      await refetch();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setPickerDay(null);
    }
  }

  async function assignKidPickToDay(day: number) {
    if (!addToPlanPick || !plan) return;
    try {
      await apiClient.post("/meal-plans/{planId}/entries", {
        path: { planId: plan.id },
        body: { entryKind: "recipe", recipeId: addToPlanPick.recipeId, dayOfWeek: day, mealSlot: "dinner" },
      });
      await refetch();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setAddToPlanPick(null);
    }
  }

  async function fillWeek() {
    if (!plan) return;
    setBusy(true);
    try {
      await apiClient.post("/meal-plans/{planId}/autofill", {
        path: { planId: plan.id },
        body: { overwriteExisting: false },
      });
      await refetch();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setBusy(false);
    }
  }

  async function publishToCalendar() {
    setBusy(true);
    try {
      await apiClient.post("/calendar/sync", { body: { weekStart } });
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-white">
      {offline && (
        <View className="bg-amber-100 p-2">
          <Text className="text-center text-xs text-amber-800">
            {cacheAgeMs && cacheAgeMs > 24 * 60 * 60 * 1000
              ? "Showing saved data from earlier"
              : "Offline — showing saved data"}
          </Text>
        </View>
      )}

      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} />}>
        <View className="gap-4 p-4">
          {kidPicks.length > 0 && (
            <View className="rounded-md bg-indigo-50 p-3">
              <Pressable onPress={() => setBannerOpen((o) => !o)} accessibilityRole="button">
                <Text className="font-semibold text-primary">
                  {bannerOpen ? "▾" : "▸"} The kids voted! ({kidPicks.length})
                </Text>
              </Pressable>
              {bannerOpen && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
                  <View className="flex-row gap-3">
                    {kidPicks
                      .filter((p) => p.recipe)
                      .map((pick) => (
                        <View key={pick.id} style={{ width: 180 }}>
                          <RecipeCard recipe={pick.recipe!} size="card" />
                          <Pressable
                            onPress={() => setAddToPlanPick(pick)}
                            className="mt-2 items-center rounded-md bg-primary py-2"
                          >
                            <Text className="text-sm font-semibold text-white">Add to plan</Text>
                          </Pressable>
                        </View>
                      ))}
                  </View>
                </ScrollView>
              )}
            </View>
          )}

          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold">This week</Text>
            <View className="flex-row gap-2">
              <Pressable
                onPress={fillWeek}
                disabled={busy || offline}
                className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-50"
              >
                <Text className="text-sm">Fill my week</Text>
              </Pressable>
              <Pressable
                onPress={publishToCalendar}
                disabled={busy || offline}
                className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-50"
              >
                <Text className="text-sm">Publish</Text>
              </Pressable>
            </View>
          </View>

          <View className={isTablet ? "flex-row flex-wrap gap-2" : "gap-2"}>
            {DAY_LABELS.map((label, day) => {
              const dayEntries = (plan?.entries ?? []).filter((e) => e.dayOfWeek === day);
              return (
                <View
                  key={day}
                  className="gap-1 rounded-md bg-gray-50 p-2"
                  style={isTablet ? { width: "13%", minHeight: 100 } : { minHeight: 100 }}
                >
                  <Text className="text-xs font-bold text-gray-500">{label}</Text>
                  {dayEntries.map(
                    (entry) =>
                      entry.recipe && (
                        <RecipeCard
                          key={entry.id}
                          recipe={entry.recipe}
                          size="compact"
                          onPress={() => router.push(`/recipes/${entry.recipe!.id}`)}
                        />
                      ),
                  )}
                  <Pressable
                    onPress={() => openPicker(day)}
                    disabled={offline}
                    className="items-center rounded-md border border-dashed border-gray-300 py-1"
                  >
                    <Text className="text-xs text-gray-500">+</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal visible={pickerDay !== null} animationType="slide" onRequestClose={() => setPickerDay(null)}>
        <ScrollView className="flex-1 bg-white p-3">
          <Pressable onPress={() => setPickerDay(null)} className="mb-2 self-end">
            <Text className="text-primary">Close</Text>
          </Pressable>
          <View className="gap-2">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} size="card" onPress={() => assignRecipe(recipe.id)} />
            ))}
          </View>
        </ScrollView>
      </Modal>

      <Modal
        visible={addToPlanPick !== null}
        animationType="fade"
        transparent
        onRequestClose={() => setAddToPlanPick(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 p-6">
          <View className="w-full max-w-xs gap-2 rounded-xl bg-white p-4">
            <Text className="mb-2 font-semibold">Add {addToPlanPick?.recipe?.name} to which day?</Text>
            {DAY_LABELS.map((label, day) => (
              <Pressable
                key={day}
                onPress={() => assignKidPickToDay(day)}
                className="rounded-md border border-gray-200 py-2"
              >
                <Text className="text-center">{label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setAddToPlanPick(null)} className="items-center py-2">
              <Text className="text-gray-500">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
