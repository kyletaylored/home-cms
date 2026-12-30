import { useCallback, useEffect, useState } from "react";
import { useNavigation, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CreatePollSchema, POLL_MAX_OPTIONS, type FamilyMember } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { MemberDot } from "@/components/member-dot";
import { useTheme } from "@/components/theme-provider";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { OFFLINE_MESSAGE } from "@/lib/hooks/use-save-recipe";

const HOUR = 60 * 60 * 1000;
const ENDS = [
  { label: "When I end it", after: null },
  { label: "In 1 hour", after: HOUR },
  { label: "In 3 hours", after: 3 * HOUR },
  { label: "In 1 day", after: 24 * HOUR },
  { label: "In 1 week", after: 7 * 24 * HOUR },
];

export default function NewPollScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const [members, setMembers] = useState<FamilyMember[] | null>(null);
  const [leftOut, setLeftOut] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [after, setAfter] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    const res = await apiClient.get("/family-members").catch(() => null);
    if (res?.data) setMembers(res.data);
    else setLoadError("The family couldn't be loaded. Try again later.");
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function start() {
    const parsed = CreatePollSchema.safeParse({
      question,
      options,
      memberIds: (members ?? []).map((member) => member.id).filter((id) => !leftOut.includes(id)),
      ...(after !== null && { closesAt: new Date(Date.now() + after).toISOString() }),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await apiClient.post("/polls", { body: parsed.data });
      if (!res.data) {
        setError(
          res.error?.code === "FORBIDDEN"
            ? "Your account can't start polls. Ask a family manager to start it."
            : "The poll wasn't started. Try again.",
        );
        return;
      }
      // Someone who went back while it was saving stays where they are.
      if (navigation.isFocused()) router.back();
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
      setError(
        e.reason === "unreachable"
          ? OFFLINE_MESSAGE
          : "The server didn't answer. The poll may have started, so look in Polls before you try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const input = "rounded-md border border-input bg-card px-3 py-2 text-foreground";
  const chip = (selected: boolean) =>
    `flex-row items-center gap-2 rounded-md border px-3 ${selected ? "border-primary bg-primary-light" : "border-border bg-card"}`;
  const chipText = (selected: boolean) => (selected ? "font-medium text-primary-text" : "text-foreground");

  return (
    <ScrollView className="flex-1 bg-background" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View className="gap-6 p-4">
        <View className="gap-2">
          <Text className="font-medium text-foreground">Question</Text>
          <TextInput
            className={input}
            style={{ minHeight: 44 }}
            placeholderTextColor={colors.mutedForeground}
            placeholder="What should we eat on Friday?"
            accessibilityLabel="Question"
            maxLength={200}
            value={question}
            onChangeText={setQuestion}
          />
        </View>

        <View className="gap-2">
          <Text className="font-medium text-foreground">Choices</Text>
          {options.map((option, index) => (
            <View key={index} className="flex-row items-center gap-2">
              <TextInput
                className={`${input} flex-1`}
                style={{ minHeight: 44 }}
                placeholderTextColor={colors.mutedForeground}
                placeholder={`Choice ${index + 1}`}
                accessibilityLabel={`Choice ${index + 1}`}
                maxLength={100}
                value={option}
                onChangeText={(value) => setOptions((all) => all.map((o, i) => (i === index ? value : o)))}
              />
              {options.length > 2 && (
                <Pressable
                  onPress={() => setOptions((all) => all.filter((_, i) => i !== index))}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove choice ${index + 1}`}
                  style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name="close" size={20} color={colors.mutedForeground} />
                </Pressable>
              )}
            </View>
          ))}
          {options.length < POLL_MAX_OPTIONS && (
            <Pressable
              onPress={() => setOptions((all) => [...all, ""])}
              className="items-center justify-center rounded-md bg-secondary"
              style={{ minHeight: 44 }}
              accessibilityRole="button"
            >
              <Text className="font-medium text-foreground">Add a choice</Text>
            </Pressable>
          )}
        </View>

        <View className="gap-2">
          <Text className="font-medium text-foreground">Who can vote</Text>
          <ErrorMessage>{loadError}</ErrorMessage>
          {loadError && (
            <Pressable
              onPress={load}
              className="items-center justify-center rounded-md bg-secondary"
              style={{ minHeight: 44 }}
              accessibilityRole="button"
            >
              <Text className="font-medium text-foreground">Try again</Text>
            </Pressable>
          )}
          <View className="flex-row flex-wrap gap-2">
            {members?.map(({ id, name, avatarColor }) => {
              const selected = !leftOut.includes(id);
              return (
                <Pressable
                  key={id}
                  onPress={() => setLeftOut((ids) => (selected ? [...ids, id] : ids.filter((other) => other !== id)))}
                  className={chip(selected)}
                  style={{ minHeight: 44 }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={name}
                >
                  <MemberDot color={avatarColor} />
                  <Text className={chipText(selected)}>{name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text className="font-medium text-foreground">Ends</Text>
          <View className="flex-row flex-wrap gap-2">
            {ENDS.map((end) => (
              <Pressable
                key={end.label}
                onPress={() => setAfter(end.after)}
                className={chip(after === end.after)}
                style={{ minHeight: 44 }}
                accessibilityRole="radio"
                accessibilityState={{ checked: after === end.after }}
              >
                <Text className={chipText(after === end.after)}>{end.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ErrorMessage>{error}</ErrorMessage>
        <Pressable
          onPress={start}
          disabled={saving || !members}
          accessibilityRole="button"
          className="items-center justify-center rounded-md bg-primary disabled:opacity-50"
          style={{ minHeight: 44 }}
        >
          <Text className="font-medium text-primary-foreground">{saving ? "Starting" : "Start poll"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
