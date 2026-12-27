import { useCallback } from "react";
import { useNavigationContainerRef } from "expo-router";

export type Section = "(tabs)" | "kids" | "connect";

/**
 * Opens a section with nothing behind it. Going in and out of Kids Mode always uses this: with `router.replace` the
 * section left behind can stay in the stack, where the back button finds it, or on top of the new one on iOS.
 */
export function useResetTo() {
  const navigation = useNavigationContainerRef();
  return useCallback(
    (section: Section) => navigation.reset({ index: 0, routes: [{ name: section }] }),
    [navigation],
  );
}
