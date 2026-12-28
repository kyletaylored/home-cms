import { useEffect, useState } from "react";
import { Stack, SplashScreen, useNavigationContainerRef, useRootNavigationState, useSegments } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { THEME } from "@home-cms/shared";
import { whenSignedOut } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useResetTo, type Section } from "@/lib/hooks/use-reset-to";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import "../global.css";

SplashScreen.preventAutoHideAsync();

const t = THEME.light;

// Opened on top of the tabs. Inside `(tabs)`, each would get a tab of its own.
const RECIPE_SCREENS = [
  { name: "recipes/[id]", title: "Recipe" },
  { name: "recipes/new", title: "New recipe" },
  { name: "recipes/generate", title: "Generate a recipe" },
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
  const kidsModeOn = useKidsMode((s) => s.on);
  const [section] = useSegments();
  const navigation = useNavigationContainerRef();
  const navigationState = useRootNavigationState();
  const navigationReady = Boolean(navigationState?.key);
  const resetTo = useResetTo();
  const redirect = redirectFrom(section, signedIn, kidsModeOn);

  useEffect(() => {
    whenSignedOut(() => void useSignedIn.getState().refresh());
    (async () => {
      await Promise.all([useSignedIn.getState().refresh(), useKidsMode.getState().restore()]);
      await useChildLogin.getState().restore();
      setReady(true);
      // Not waited for, so the app still opens when the server can't be reached.
      if (!useSignedIn.getState().signedIn) return;
      const result = await useChildLogin.getState().check().catch(() => null);
      if (result === "left") resetTo("(tabs)");
    })();
  }, [resetTo]);

  useEffect(() => {
    if (navigationReady && redirect) resetTo(redirect);
  }, [navigationReady, redirect, resetTo]);

  // A link can open a recipe with nothing behind it to go back to. Not done with `initialRouteName`: that loads the
  // planner on every launch, before the sign-in and Kids Mode checks above.
  const loneRecipe =
    ready && navigationReady && !redirect && section === "recipes" && navigationState?.routes.length === 1
      ? navigationState.routes[0]
      : null;
  useEffect(() => {
    if (loneRecipe) navigation.reset({ index: 1, routes: [{ name: "(tabs)" }, loneRecipe] });
  }, [loneRecipe, navigation]);

  // Kept up until the right screen is showing, so another one doesn't flash by first.
  const showing = ready && !redirect;
  useEffect(() => {
    if (showing) SplashScreen.hideAsync();
  }, [showing]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="connect" />
        <Stack.Screen name="(tabs)" />
        {RECIPE_SCREENS.map(({ name, title }) => (
          <Stack.Screen
            key={name}
            name={name}
            options={{
              title,
              headerShown: true,
              headerBackTitleVisible: false,
              headerStyle: { backgroundColor: t.card },
              headerShadowVisible: false,
              headerTintColor: t.foreground,
            }}
          />
        ))}
        <Stack.Screen name="kids" options={{ presentation: "fullScreenModal" }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
