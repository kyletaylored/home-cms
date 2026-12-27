import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { SECURE_STORE_KEYS } from "@/lib/api/client";

interface SignedInState {
  /** While false, the root layout keeps the app on the sign-in screen. */
  signedIn: boolean;
  serverUrl: string | null;
  /** Reads whether a server and a token are stored. Call it after either changes. */
  refresh: () => Promise<void>;
}

export const useSignedIn = create<SignedInState>((set) => ({
  signedIn: false,
  serverUrl: null,
  refresh: async () => {
    const [serverUrl, accessToken] = await Promise.all([
      SecureStore.getItemAsync(SECURE_STORE_KEYS.SERVER_URL),
      SecureStore.getItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN),
    ]);
    set({ signedIn: Boolean(serverUrl && accessToken), serverUrl });
  },
}));
