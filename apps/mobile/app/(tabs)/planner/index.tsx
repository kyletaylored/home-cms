import { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, RefreshControl, View, Text, Pressable, Modal } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import type { Recipe, KidsPickWithRecipe } from "@home-cms/shared";
import { RecipeCard } from "@/components/recipe-card";
import { useTheme } from "@/components/theme-provider";
import { useApi } from "@/lib/hooks/use-api";
import { useTabletLayout } from "@/lib/hooks/use-tablet-layout";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { useHouseholdDates } from "@/lib/household-dates";
import { cachePlan, getCachedPlan } from "@/lib/cache/local-cache";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The date (YYYY-MM-DD) of a day of the week that starts on `weekStart`. */
function dateOf(weekStart: string, day: number): string {
  const date = new Date(`${weekStart}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + day);
  return date.toISOString().slice(0, 10);
}

export default function PlannerScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { isTablet } = useTabletLayout();
  const dates = useHouseholdDates();
  const weekStart = dates?.weekStart;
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

  // A poll's winner can be planned while this tab waits in the background. The first load is `useApi`'s own.
  const seen = useRef(false);
  const reload = useRef(refetch);
  reload.current = refetch;
  useFocusEffect(
    useCallback(() => {
      if (seen.current) void reload.current();
      seen.current = true;
    }, []),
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
            <Text className="text-xl font-bold text-foreground">This week</Text>
            <View className="flex-row gap-2">
              <Pressable
                onPress={fillWeek}
                disabled={busy || offline}
                className="min-h-[44px] justify-center rounded-md bg-primary px-4 active:opacity-90 disabled:opacity-50"
              >
                <Text className="text-sm font-semibold text-primary-foreground">Fill my week</Text>
              </Pressable>
              <Pressable
                onPress={publishToCalendar}
                disabled={busy || offline}
                className="min-h-[44px] justify-center rounded-md border border-input bg-card px-4 active:bg-secondary disabled:opacity-50"
              >
                <Text className="text-sm text-foreground">Publish</Text>
              </Pressable>
            </View>
          </View>

          <View className={isTablet ? "flex-row flex-wrap gap-2" : "gap-2"}>
            {DAY_LABELS.map((label, day) => {
              const dayEntries = (plan?.entries ?? []).filter((e) => e.dayOfWeek === day);
              const date = weekStart && dateOf(weekStart, day);
              const isToday = date !== undefined && date === dates?.today;
              const isPast = date !== undefined && dates !== null && date < dates.today;
              return (
                <View
                  key={day}
                  testID={`day-${label}`}
                  className={`gap-2 rounded-lg p-3 ${isToday ? "bg-primary-strong" : "bg-card"}`}
                  style={isTablet ? { width: "13%", minHeight: 100 } : { minHeight: 100 }}
                >
                  <View className="flex-row flex-wrap items-center gap-2" accessible accessibilityRole="header">
                    <Text className={`text-base font-semibold ${isToday ? "text-primary-strong-foreground" : "text-foreground"}`}>{label}</Text>
                    {date && (
                      <Text
                        className={`text-3xl font-bold ${
                          isToday ? "text-primary-strong-foreground" : isPast ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {Number(date.slice(8))}
                      </Text>
                    )}
                    {isToday && <Text className="ml-auto text-sm font-semibold text-primary-strong-foreground">Today</Text>}
                  </View>
                  {dayEntries.map((entry) =>
                    entry.recipe ? (
                      <RecipeCard
                        key={entry.id}
                        recipe={entry.recipe}
                        size="compact"
                        onPress={() => router.push(`/recipes/${entry.recipe!.id}`)}
                      />
                    ) : (
                      <View key={entry.id} className="rounded-md bg-background p-2">
                        <Text className="text-base font-semibold text-foreground">
                          {entry.entryKind === "leftovers" ? "Leftovers" : (entry.freeformLabel ?? "Meal")}
                        </Text>
                        {entry.leftoverSourceRecipeName && (
                          <Text className="text-xs text-muted-foreground">{entry.leftoverSourceRecipeName}</Text>
                        )}
                      </View>
                    ),
                  )}
                  {plan && dayEntries.length === 0 && (
                    <Text className={`text-sm ${isToday ? "text-primary-strong-foreground" : "text-muted-foreground"}`}>Nothing planned</Text>
                  )}
                  <Pressable
                    onPress={() => openPicker(day)}
                    disabled={offline}
                    accessibilityRole="button"
                    accessibilityLabel={`Add a meal for ${label}`}
                    className="items-center justify-center rounded-md border border-input bg-card active:bg-secondary disabled:opacity-50"
                    style={{ minHeight: 44 }}
                  >
                    <Text className="text-sm font-semibold text-foreground">{isTablet ? "Add" : "Add a meal"}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal visible={pickerDay !== null} animationType="slide" onRequestClose={() => setPickerDay(null)}>
        <SafeAreaView className="flex-1 bg-background">
          <ScrollView className="flex-1 p-3">
            <Pressable onPress={() => setPickerDay(null)} className="mb-2 self-end">
              <Text className="font-medium text-primary-text">Close</Text>
            </Pressable>
            <View className="gap-2">
              {recipes.map((recipe) => (
                <RecipeCard key={recipe.id} recipe={recipe} size="card" onPress={() => assignRecipe(recipe.id)} />
              ))}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={addToPlanPick !== null}
        animationType="fade"
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setAddToPlanPick(null)}
      >
        <View className="flex-1 items-center justify-center bg-scrim p-6">
          <View className="w-full max-w-xs gap-2 rounded-lg bg-card p-4">
            <Text className="mb-2 font-medium text-foreground">Add {addToPlanPick?.recipe?.name} to which day?</Text>
            {DAY_LABELS.map((label, day) => (
              <Pressable
                key={day}
                onPress={() => assignKidPickToDay(day)}
                className="rounded-md border border-input bg-card py-2"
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
