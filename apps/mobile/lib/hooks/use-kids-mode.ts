import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const KEY = "KIDS_MODE";

interface KidsModeState {
  /** While true, the root layout keeps the app inside Kids Mode. */
  on: boolean;
  /** Reads what was stored before the app was closed. */
  restore: () => Promise<void>;
  enter: () => void;
  /** Only after the PIN or a sign-in was accepted. */
  leave: () => void;
}

// Stored on the device, so closing the app doesn't end Kids Mode.
export const useKidsMode = create<KidsModeState>((set, get) => ({
  on: false,
  restore: async () => {
    set({ on: (await SecureStore.getItemAsync(KEY)) === "1" });
  },
  enter: () => {
    if (get().on) return;
    set({ on: true });
    SecureStore.setItemAsync(KEY, "1").catch(() => {});
  },
  leave: () => {
    set({ on: false });
    SecureStore.deleteItemAsync(KEY).catch(() => {});
  },
}));
