import { Switch as NativeSwitch, type SwitchProps } from "react-native";
import { useTheme } from "@/components/theme-provider";

/** The device's own switch, in the household's colours. */
export function Switch(props: Omit<SwitchProps, "trackColor" | "thumbColor" | "ios_backgroundColor">) {
  const { mode, colors } = useTheme();
  return (
    <NativeSwitch
      {...props}
      trackColor={{ false: colors.input, true: colors.primary }}
      ios_backgroundColor={colors.input}
      // Android's knob is wider than its track, so it has to stand out from the page too.
      thumbColor={mode === "dark" ? colors.foreground : colors.card}
    />
  );
}
