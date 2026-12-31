import { useCallback } from "react";
import * as SecureStore from "expo-secure-store";
import { apiClient, SECURE_STORE_KEYS } from "@/lib/api/client";
import { cacheTimeZone } from "@/lib/cache/local-cache";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { useResetTo } from "@/lib/hooks/use-reset-to";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";

/** Signs the app out and opens the sign-in screen. In Kids Mode, only after the PIN was accepted. */
export function useDisconnect() {
  const resetTo = useResetTo();
  return useCallback(async () => {
    const refreshToken = await SecureStore.getItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
    // Ends the session on the server too. Not waited for: signing out has to work without it.
    if (refreshToken) apiClient.post("/auth/logout", { body: { refreshToken } }).catch(() => {});
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.SERVER_URL);
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
    await cacheTimeZone(null);
    useNotifications.getState().forget();
    await useThemeSettings.getState().forget();
    await useSignedIn.getState().refresh();
    resetTo("connect");
    // Last, so the Kids Mode screens are gone and don't ask who is using them.
    await useChildLogin.getState().clear();
    useKidsMode.getState().leave();
  }, [resetTo]);
}
