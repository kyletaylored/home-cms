import { useEffect, useState } from "react";
import { ScrollView, RefreshControl, View, Text, Pressable, Modal } from "react-native";
import { useRouter } from "expo-router";
import type { Recipe, KidsPickWithRecipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { useTheme } from "@/components/theme-provider";
import { useApi } from "@/lib/hooks/use-api";
import { useTabletLayout } from "@/lib/hooks/use-tablet-layout";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { useHouseholdDates } from "@/lib/household-dates";
import { cachePlan, getCachedPlan } from "@/lib/cache/local-cache";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function PlannerScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { isTablet } = useTabletLayout();
  const weekStart = useHouseholdDates()?.weekStart;
  const [pickerDay, setPickerDay] = useState<number | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [busy, setBusy] = useState(false);
  const [kidPicks, setKidPicks] = useState<KidsPickWithRecipe[]>([]);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [addToPlanPick, setAddToPlanPick] = useState<KidsPickWithRecipe | null>(null);

  useEffect(() => {
    if (!weekStart) return;
    let current = true;
    (async () => {
      const res = await apiClient.get("/kids-picks", { query: { week_start: weekStart } });
      if (current) setKidPicks(res.data ?? []);
    })();
    return () => {
      current = false;
    };
  }, [weekStart]);

  const { data: plan, loading, offline, cacheAgeMs, refetch } = useApi(
    "/meal-plans",
    weekStart ? { query: { week_start: weekStart } } : null,
    {
      cacheKey: `plan:${weekStart}`,
      saveToCache: async (data) => {
        if (weekStart) await cachePlan(weekStart, data);
      },
      loadFromCache: async () => (weekStart ? getCachedPlan(weekStart) : null),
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
    if (!weekStart) return;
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
    <View className="flex-1 bg-background">
      {offline && (
        <View className="border-b border-border bg-secondary p-2">
          <Text className="text-center text-xs text-foreground">
            {cacheAgeMs && cacheAgeMs > 24 * 60 * 60 * 1000
              ? "Showing saved data from earlier"
              : "Offline — showing saved data"}
          </Text>
        </View>
      )}

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refetch}
            tintColor={colors.mutedForeground}
            colors={[colors.primary]}
            progressBackgroundColor={colors.card}
          />
        }
      >
        <View className="gap-4 p-4">
          {kidPicks.length > 0 && (
            <View className="rounded-lg border border-border bg-primary-light p-3">
              <Pressable onPress={() => setBannerOpen((o) => !o)} accessibilityRole="button">
                <Text className="font-medium text-primary-text">
                  {bannerOpen ? "▾" : "▸"} The kids voted ({kidPicks.length})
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
                            <Text className="text-sm font-medium text-primary-foreground">Add to plan</Text>
                          </Pressable>
                        </View>
                      ))}
                  </View>
                </ScrollView>
              )}
            </View>
          )}

          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold text-foreground">This week</Text>
            <View className="flex-row gap-2">
              <Pressable
                onPress={fillWeek}
                disabled={busy || offline}
                className="rounded-md border border-border bg-card px-3 py-1.5 disabled:opacity-50"
              >
                <Text className="text-sm text-foreground">Fill my week</Text>
              </Pressable>
              <Pressable
                onPress={publishToCalendar}
                disabled={busy || offline}
                className="rounded-md border border-border bg-card px-3 py-1.5 disabled:opacity-50"
              >
                <Text className="text-sm text-foreground">Publish</Text>
              </Pressable>
            </View>
          </View>

          <View className={isTablet ? "flex-row flex-wrap gap-2" : "gap-2"}>
            {DAY_LABELS.map((label, day) => {
              const dayEntries = (plan?.entries ?? []).filter((e) => e.dayOfWeek === day);
              return (
                <View
                  key={day}
                  className="gap-1 rounded-lg border border-border bg-secondary p-2"
                  style={isTablet ? { width: "13%", minHeight: 100 } : { minHeight: 100 }}
                >
                  <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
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
                    className="items-center rounded-md border border-dashed border-border py-1"
                  >
                    <Text className="text-xs text-muted-foreground">+</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal visible={pickerDay !== null} animationType="slide" onRequestClose={() => setPickerDay(null)}>
        <ScrollView className="flex-1 bg-background p-3">
          <Pressable onPress={() => setPickerDay(null)} className="mb-2 self-end">
            <Text className="font-medium text-primary-text">Close</Text>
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
        <View className="flex-1 items-center justify-center bg-scrim p-6">
          <View className="w-full max-w-xs gap-2 rounded-lg border border-border bg-card p-4">
            <Text className="mb-2 font-medium text-foreground">Add {addToPlanPick?.recipe?.name} to which day?</Text>
            {DAY_LABELS.map((label, day) => (
              <Pressable
                key={day}
                onPress={() => assignKidPickToDay(day)}
                className="rounded-md border border-border bg-card py-2"
              >
                <Text className="text-center text-foreground">{label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setAddToPlanPick(null)} className="items-center py-2">
              <Text className="text-muted-foreground">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
