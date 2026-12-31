import { useCallback } from "react";
import { useNavigationContainerRef } from "expo-router";
import type { NavigationState, PartialRoute, Route } from "expo-router/react-navigation";

export type Section = "(tabs)" | "kids" | "connect";

/** The state of the stack in app/_layout.tsx, which Expo Router may keep inside a state of its own. */
export function rootStackOf(state: NavigationState | undefined): NavigationState | undefined {
  let current = state;
  while (current && !current.routeNames.includes("(tabs)")) {
    current = current.routes[current.index]?.state as NavigationState | undefined;
  }
  return current;
}

/** Puts these screens in the stack in place of what is there, with the last one on top. */
export function resetRootStack(
  navigation: ReturnType<typeof useNavigationContainerRef>,
  routes: (Route<string> | PartialRoute<Route<string>>)[],
) {
  const stack = rootStackOf(navigation.getRootState());
  // Has to be a whole state: the router ignores one with only `index` and `routes`. It adds the missing route keys.
  if (stack) navigation.reset({ ...stack, index: routes.length - 1, routes: routes as NavigationState["routes"] });
}

/**
 * Opens a section with nothing behind it. Going in and out of Kids Mode always uses this: with `router.replace` the
 * section left behind can stay in the stack, where the back button finds it, or on top of the new one on iOS.
 */
export function useResetTo() {
  const navigation = useNavigationContainerRef();
  return useCallback((section: Section) => resetRootStack(navigation, [{ name: section }]), [navigation]);
}
