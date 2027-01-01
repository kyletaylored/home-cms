import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { Stack, useNavigationContainerRef, useRootNavigationState, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardRoom } from "@/components/keyboard-room";
import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { whenSignedOut } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { resetRootStack, rootStackOf, useResetTo, type Section } from "@/lib/hooks/use-reset-to";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";
import "../global.css";

SplashScreen.preventAutoHideAsync();

// Opened on top of the tabs. Inside `(tabs)`, each would get a tab of its own.
const TOP_SCREENS = [
  { name: "recipes/[id]", title: "Recipe" },
  { name: "recipes/new", title: "New recipe" },
  { name: "recipes/generate", title: "Generate a recipe" },
  { name: "polls/index", title: "Polls" },
  { name: "polls/new", title: "New poll" },
  { name: "notifications/index", title: "Notifications" },
  { name: "screens/index", title: "Kitchen screens" },
];

/** The section to go to instead of the one on screen, or null to stay. */
function redirectFrom(section: string | undefined, signedIn: boolean, kidsModeOn: boolean): Section | null {
  // Open to a parent whose PIN can't be checked too: it needs a password.
  if (section === "connect") return null;
  if (!signedIn) return "connect";
  // Any other screen (after a restart, or from a link) leads back to Kids Mode while it is on.
  if (kidsModeOn) return section === "kids" ? null : "kids";
  return section === undefined ? "(tabs)" : null;
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const signedIn = useSignedIn((s) => s.signedIn);
  const serverUrl = useSignedIn((s) => s.serverUrl);
  const kidsModeOn = useKidsMode((s) => s.on);
  const [section] = useSegments();
  const navigation = useNavigationContainerRef();
  const stack = rootStackOf(useRootNavigationState());
  const resetTo = useResetTo();
  const redirect = redirectFrom(section, signedIn, kidsModeOn);

  useEffect(() => {
    whenSignedOut(() => {
      useNotifications.getState().forget();
      void useSignedIn.getState().refresh();
    });
    (async () => {
      await Promise.all([
        useSignedIn.getState().refresh(),
        useKidsMode.getState().restore(),
        useThemeSettings.getState().restore(),
      ]);
      await useChildLogin.getState().restore();
      setReady(true);
      // Not waited for, so the app still opens when the server can't be reached.
      if (!useSignedIn.getState().signedIn) return;
      const result = await useChildLogin.getState().check().catch(() => null);
      if (result === "left") resetTo("(tabs)");
    })();
  }, [resetTo]);

  // An admin can pick another theme on the web at any time, so it is asked for again whenever the app is opened.
  useEffect(() => {
    if (!ready || !signedIn) return;
    const { refresh } = useThemeSettings.getState();
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, [ready, signedIn, serverUrl]);

  useEffect(() => {
    if (ready && redirect) resetTo(redirect);
  }, [ready, redirect, resetTo]);

  // A link can open one of the TOP_SCREENS with nothing behind it to go back to. Not done with `initialRouteName`: that loads the
  // planner on every launch, before the sign-in and Kids Mode checks above.
  const loneScreen =
    ready && !redirect && ["recipes", "polls", "notifications", "screens"].includes(section ?? "") && stack?.routes.length === 1
      ? stack.routes[0]
      : null;
  useEffect(() => {
    if (loneScreen) resetRootStack(navigation, [{ name: "(tabs)" }, loneScreen]);
  }, [loneScreen, navigation]);

  // Kept up until the right screen is showing, so another one doesn't flash by first.
  const showing = ready && !redirect;
  useEffect(() => {
    if (showing) SplashScreen.hideAsync();
  }, [showing]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <RootStack />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootStack() {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  // On some phones the bottom inset grows with the keyboard, which makes room for it already. No system bar is this high.
  const keyboardInInset = bottom > 100;
  // The app is drawn behind Android's navigation bar and the iPhone's home bar. In the tabs, the tab bar keeps clear.
  const aboveBar = { backgroundColor: colors.background, paddingBottom: bottom };
  return (
    <KeyboardRoom enabled={!keyboardInInset}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="connect" options={{ contentStyle: aboveBar }} />
        <Stack.Screen name="(tabs)" />
        {TOP_SCREENS.map(({ name, title }) => (
          <Stack.Screen
            key={name}
            name={name}
            options={{
              title,
              contentStyle: aboveBar,
              headerShown: true,
              headerBackButtonDisplayMode: "minimal",
              headerStyle: { backgroundColor: colors.primaryStrong },
              headerShadowVisible: false,
              headerTintColor: colors.primaryStrongForeground,
            }}
          />
        ))}
        <Stack.Screen name="kids" options={{ presentation: "fullScreenModal" }} />
      </Stack>
    </KeyboardRoom>
  );
}
