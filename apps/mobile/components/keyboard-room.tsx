import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";

/**
 * Shrinks what is inside it while Android's keyboard is open, so the keyboard covers no field. Android doesn't do this itself
 * for an app that is drawn behind its system bars. The root layout has one; a `Modal` with a text field needs its own.
 */
export function KeyboardRoom({ enabled = true, children }: { enabled?: boolean; children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={enabled && Platform.OS === "android"}>
      {children}
    </KeyboardAvoidingView>
  );
}
