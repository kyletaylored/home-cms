import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { apiClient } from "@/lib/api/client";
import { useKidSession } from "@/lib/hooks/use-kid-session";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";

const KEY = "CHILD_LOGIN";

interface ChildMember {
  id: string;
  name: string;
}

interface ChildLoginState {
  /** The member whose own login this is, or null for a grown-up's. While set, the app is only Kids Mode. */
  member: ChildMember | null;
  /** Reads what was stored before the app was closed. */
  restore: () => Promise<void>;
  /**
   * Asks the server whose login this is, after signing in and at each start, since an admin can change it. A child's
   * login turns Kids Mode on. "left" means it was a child's and no longer is, so Kids Mode is off. Throws when the
   * server can't be reached or won't say.
   */
  check: () => Promise<"left" | void>;
  clear: () => Promise<void>;
}

// Only the newest check counts: a slow one from the start of the app may be about a session that has been replaced.
let latestCheck = 0;

export const useChildLogin = create<ChildLoginState>((set, get) => {
  const signInAs = (member: ChildMember) => {
    set({ member });
    useKidSession.getState().select(member.id, member.name);
    useKidsMode.getState().enter();
  };

  return {
    member: null,
    restore: async () => {
      try {
        const stored = await SecureStore.getItemAsync(KEY);
        if (stored) signInAs(JSON.parse(stored) as ChildMember);
      } catch {
        // Not readable: check() finds out again.
      }
    },
    check: async () => {
      const thisCheck = ++latestCheck;
      const me = await apiClient.get("/auth/me");
      if (thisCheck !== latestCheck) return;
      if (!me.data) throw new Error("No answer about this login");
      if (me.data.role !== "child") {
        // Was a child's, and an admin has given it another role: Kids Mode isn't theirs any more.
        if (!get().member) return;
        useKidsMode.getState().leave();
        await get().clear();
        return "left";
      }
      useKidsMode.getState().enter(); // before anything else can go wrong
      const userId = me.data.id;
      const members = await apiClient.get("/family-members");
      if (thisCheck !== latestCheck) return;
      const own = members.data?.find((member) => member.userId === userId);
      if (!own) throw new Error("This login has no family member");
      const member = { id: own.id, name: own.name };
      await SecureStore.setItemAsync(KEY, JSON.stringify(member));
      signInAs(member);
    },
    clear: async () => {
      latestCheck++;
      await SecureStore.deleteItemAsync(KEY);
      set({ member: null });
      useKidSession.getState().clear();
    },
  };
});
