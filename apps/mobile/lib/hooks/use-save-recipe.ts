import { useState } from "react";
import { useNavigation, useRouter } from "expo-router";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import type { ApiBody } from "@/lib/api/contract";

export const OFFLINE_MESSAGE = "The server can't be reached. Check your connection, then try again.";

// The server's own text isn't written for people, so each case is worded here.
const REFUSED: Record<string, string> = {
  VALIDATION_ERROR: "The recipe wasn't saved. Check what you filled in, then try again.",
  FORBIDDEN: "Your account can't add recipes. Ask a family manager to add it.",
  UNAUTHORIZED: "The recipe wasn't saved, because the app is signed out.",
};

/** Saves a new recipe and opens it, or says why it couldn't. */
export function useSaveRecipe() {
  const router = useRouter();
  const navigation = useNavigation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(body: ApiBody<"post", "/recipes">) {
    setSaving(true);
    setError(null);
    try {
      const res = await apiClient.post("/recipes", { body });
      if (!res.data) {
        setError(REFUSED[res.error?.code ?? ""] ?? "The recipe wasn't saved. Try again.");
        return;
      }
      // Someone who went back while it was saving stays where they are.
      if (navigation.isFocused()) router.replace(`/recipes/${res.data.id}`);
    } catch (e) {
      if (!(e instanceof ApiOfflineError)) throw e;
      setError(
        e.reason === "unreachable"
          ? OFFLINE_MESSAGE
          : "The server didn't confirm the save. The recipe may be there, so look in Recipes before you try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return { save, saving, error, clearError: () => setError(null) };
}
