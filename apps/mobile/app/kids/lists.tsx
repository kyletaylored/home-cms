import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/components/theme-provider";
import { ErrorMessage } from "@/components/error-message";
import { KidsTabs } from "@/components/kids-tabs";
import { apiClient } from "@/lib/api/client";
import type { ApiData } from "@/lib/api/contract";
import { useChildLogin } from "@/lib/hooks/use-child-login";

type List = ApiData<"get", "/lists">[number];
type Item = NonNullable<List["items"]>[number];

/** Things to ask for. What a child adds goes straight on the list, in their name. */
export default function KidsListsScreen() {
  const { colors } = useTheme();
  const memberId = useChildLogin((s) => s.member?.id);
  const [lists, setLists] = useState<List[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiClient.get("/lists").catch(() => null);
    if (res?.data) setLists(res.data);
    else setError("The lists couldn't be loaded. Try again later.");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = lists?.find(({ id }) => id === openId) ?? lists?.[0];

  const items = list?.items ?? [];

  /** Sends a change and shows the list as it then is. True when it worked. */
  async function change(send: () => Promise<{ error: unknown }>, problem: string): Promise<boolean> {
    setSaving(true);
    setError(null);
    const res = await send().catch(() => null);
    const worked = res !== null && !res.error;
    if (!worked) setError(problem);
    await load();
    setSaving(false);
    return worked;
  }

  async function add() {
    if (!list || !label.trim() || saving) return;
    const body = { label: label.trim() };
    const added = await change(
      () => apiClient.post("/lists/{id}/items", { path: { id: list.id }, body }),
      "That may not have been added. Look for it on the list, then try again.",
    );
    if (added) setLabel("");
  }

  const onItem = (item: Item) => ({ path: { id: item.listId, itemId: item.id } });

  return (
    <View className="flex-1 bg-background">
      <Text className="p-4 text-2xl font-semibold text-foreground">What do you need?</Text>
      <View className="px-4">
        <ErrorMessage>{error}</ErrorMessage>
      </View>

      {lists && lists.length > 1 && (
        <View className="mb-2 flex-row flex-wrap gap-2 px-4">
          {lists.map(({ id, name }) => (
            <Pressable
              key={id}
              onPress={() => setOpenId(id)}
              className={`justify-center rounded-md px-4 ${id === list?.id ? "bg-primary" : "bg-secondary"}`}
              style={{ minHeight: 56 }}
              accessibilityRole="button"
              accessibilityState={{ selected: id === list?.id }}
            >
              <Text className={id === list?.id ? "font-medium text-primary-foreground" : "text-foreground"}>{name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {list && (
        <View className="mb-2 flex-row gap-2 px-4">
          <TextInput
            className="flex-1 rounded-md border border-input bg-card px-3 text-foreground"
            style={{ minHeight: 56 }}
            placeholderTextColor={colors.mutedForeground}
            placeholder={`Add to ${list.name}`}
            value={label}
            onChangeText={setLabel}
            onSubmitEditing={add}
          />
          <Pressable
            onPress={add}
            disabled={saving || !label.trim()}
            className="items-center justify-center rounded-md bg-primary px-6 disabled:opacity-50"
            style={{ minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="font-medium text-primary-foreground">Add</Text>
          </Pressable>
        </View>
      )}

      <ScrollView className="flex-1 px-4" keyboardShouldPersistTaps="handled">
        {items.map((item) => (
          <View key={item.id} className="flex-row items-center border-b border-border">
            <Pressable
              onPress={() =>
                change(
                  () =>
                    apiClient.patch("/lists/{id}/items/{itemId}", { ...onItem(item), body: { checked: item.checked ? 0 : 1 } }),
                  "That couldn't be changed. Try again.",
                )
              }
              disabled={saving}
              className="flex-1 flex-row items-center gap-3 py-2"
              style={{ minHeight: 56 }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.checked === 1 }}
              accessibilityLabel={item.label}
            >
              <Ionicons
                name={item.checked ? "checkbox" : "square-outline"}
                size={24}
                color={item.checked ? colors.primary : colors.mutedForeground}
              />
              <Text
                className={`flex-1 text-lg ${item.checked ? "text-muted-foreground line-through" : "text-foreground"}`}
              >
                {item.label}
              </Text>
            </Pressable>
            {item.addedByMemberId === memberId && (
              <Pressable
                onPress={() =>
                  change(
                    () => apiClient.delete("/lists/{id}/items/{itemId}", onItem(item)),
                    "That couldn't be removed. Try again.",
                  )
                }
                disabled={saving}
                className="items-center justify-center"
                style={{ minHeight: 56, minWidth: 56 }}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.label}`}
              >
                <Ionicons name="close" size={24} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
        ))}
        {list && items.length === 0 && <Text className="text-muted-foreground">Nothing on this list yet</Text>}
        {lists?.length === 0 && <Text className="text-muted-foreground">No lists yet. Ask a parent to make one</Text>}
      </ScrollView>

      <KidsTabs current="lists" />
    </View>
  );
}
