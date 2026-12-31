import { useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { currentWeekStart, eventTimes, MEAL_SLOTS, todayInZone, weekAndDay, type MealSlot, type Poll } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { OFFLINE_MESSAGE } from "@/lib/hooks/use-save-recipe";

export type PollOption = Poll["options"][number];

const SLOT_LABELS: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
const DAYS = 14;
/** On the hour from 8 in the morning to 9 in the evening. The calendar on the web page has every other time. */
const TIMES = Array.from({ length: 14 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);

/** Today and the days after it, as YYYY-MM-DD. */
function daysFrom(today: string): string[] {
  return Array.from({ length: DAYS }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
}
function dayLabel(date: string, index: number): string {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
const timeLabel = (time: string) =>
  new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(`2000-01-01T${time}:00Z`));

/** Puts a winning choice in the meal plan or on the calendar. */
export function PlanWinnerSheet({
  option,
  timeZone,
  onClose,
}: {
  option: PollOption;
  timeZone: string | undefined;
  onClose: () => void;
}) {
  const [days] = useState(() => daysFrom(todayInZone(new Date(), timeZone)));
  const [place, setPlace] = useState<"meal" | "event">(option.recipeId ? "meal" : "event");
  const [date, setDate] = useState(days[0]!);
  const [slot, setSlot] = useState<MealSlot>("dinner");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);
  // The phone app has no calendar, and its planner shows this week.
  const seenHere = place === "meal" && weekAndDay(date).weekStart === currentWeekStart(new Date(), timeZone);
  const result = `${option.label} is ${place === "meal" ? "in the meal plan" : "on the calendar"}`;
  const [planned, setPlanned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (place === "event") return apiClient.post("/calendar-events", { body: { title: option.label, ...eventTimes(date, time) } });
    const { weekStart, dayOfWeek } = weekAndDay(date);
    const plan = await apiClient.get("/meal-plans", { query: { week_start: weekStart } });
    if (!plan.data) return plan;
    const what = option.recipeId
      ? { entryKind: "recipe" as const, recipeId: option.recipeId }
      : { entryKind: "freeform" as const, freeformLabel: option.label };
    return apiClient.post("/meal-plans/{planId}/entries", {
      path: { planId: plan.data.id },
      body: { dayOfWeek, mealSlot: slot, ...what },
    });
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const res = await add();
      if (!res.data) {
        setError(
          res.error?.code === "FORBIDDEN"
            ? "Your account can't plan this. Ask a family manager."
            : res.error?.code === "NOT_FOUND" && option.recipeId
              ? "This recipe isn't there any more."
              : "It wasn't added. Try again.",
        );
        return;
      }
      setPlanned(true);
      AccessibilityInfo.announceForAccessibility(result);
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
      setError(
        e.reason === "unreachable"
          ? OFFLINE_MESSAGE
          : `The server didn't answer. It may have been added, so look in the ${place === "meal" ? "planner" : "calendar"}${seenHere ? "" : " on the web page"} before you try again.`,
      );
    } finally {
      setSaving(false);
    }
  }

  const close = () => {
    if (!saving) onClose();
  };
  if (planned) {
    return (
      <Modal visible animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
        <View className="flex-1 justify-end bg-scrim">
          <SafeAreaView edges={["bottom"]} className="rounded-t-lg bg-card">
            <View className="gap-5 p-6">
              <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
                {result}
              </Text>
              <Text className="text-foreground">
                {[dayLabel(date, days.indexOf(date)), place === "meal" ? SLOT_LABELS[slot] : time ? timeLabel(time) : "All day"].join(", ")}
              </Text>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                className="items-center justify-center rounded-md bg-primary"
                style={{ minHeight: 48 }}
              >
                <Text className="font-semibold text-primary-foreground">Done</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    );
  }
  return (
    <Modal visible animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View className="flex-1 justify-end bg-scrim">
        <SafeAreaView edges={["bottom"]} className="rounded-t-lg bg-card" style={{ maxHeight: "90%" }}>
          <ScrollView contentContainerClassName="gap-5 p-6">
            <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
              Plan {option.label}
            </Text>
            <Choices
              label="Add to"
              choices={[
                { value: "meal", label: "Meal plan" },
                { value: "event", label: "Calendar" },
              ]}
              value={place}
              onChange={setPlace}
            />
            <Choices label="Day" choices={days.map((day, i) => ({ value: day, label: dayLabel(day, i) }))} value={date} onChange={setDate} />
            {place === "meal" ? (
              <Choices label="Meal" choices={MEAL_SLOTS.map((meal) => ({ value: meal, label: SLOT_LABELS[meal] }))} value={slot} onChange={setSlot} />
            ) : (
              <Choices
                label="Starts at"
                choices={[{ value: "", label: "All day" }, ...TIMES.map((at) => ({ value: at, label: timeLabel(at) }))]}
                value={time}
                onChange={setTime}
              />
            )}
          </ScrollView>
          <View className="gap-3 border-t border-border p-6 pt-4">
            <ErrorMessage>{error}</ErrorMessage>
            <View className="flex-row gap-2">
              <Pressable
                onPress={close}
                disabled={saving}
                accessibilityRole="button"
                className="flex-1 items-center justify-center rounded-md border border-input bg-card disabled:opacity-50"
                style={{ minHeight: 48 }}
              >
                <Text className="font-semibold text-foreground">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={submit}
                disabled={saving}
                accessibilityRole="button"
                className="flex-1 items-center justify-center rounded-md bg-primary disabled:opacity-50"
                style={{ minHeight: 48 }}
              >
                <Text className="font-semibold text-primary-foreground">
                  {saving ? "Adding" : place === "meal" ? "Add to meal plan" : "Add to calendar"}
                </Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Choices<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text className="font-medium text-foreground">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {choices.map((choice) => {
          const selected = choice.value === value;
          return (
            <Pressable
              key={choice.value}
              onPress={() => onChange(choice.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className={`justify-center rounded-md border px-3 ${selected ? "border-primary bg-primary-light" : "border-input bg-card"}`}
              style={{ minHeight: 44 }}
            >
              <Text className={selected ? "font-medium text-primary-text" : "text-foreground"}>{choice.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
