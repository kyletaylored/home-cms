import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { KIDS_PIN_MAX_LENGTH, KIDS_PIN_MIN_LENGTH } from "@home-cms/shared";

const KEYPAD = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "⌫"],
];

// Shared by PinExitSheet (exiting Kids Mode) and RedeemPinSheet (cashing
// out a reward/payout) — same animated dot-progress + numeric keypad,
// different action on Confirm. A PIN has 4 to 6 digits, so the pad never
// submits by itself: it would try the first 4 digits of a longer PIN.
export function PinPad({
  onSubmit,
  locked,
  lockedMessage,
}: {
  /** Resolves to null when the PIN was accepted, or to the message to show. */
  onSubmit: (pin: string) => Promise<string | null>;
  locked?: boolean;
  lockedMessage?: string;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const shakeX = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  function handleKeyPress(key: string) {
    if (locked || checking) return;
    setError(null);
    if (key === "⌫") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    setPin((p) => (p.length < KIDS_PIN_MAX_LENGTH ? p + key : p));
  }

  const canConfirm = pin.length >= KIDS_PIN_MIN_LENGTH && !locked && !checking;

  async function confirm() {
    if (!canConfirm) return;
    setChecking(true);
    // Only a lost connection throws.
    const problem = await onSubmit(pin).catch(() => "Can't reach the server. Try again.");
    setChecking(false);
    setPin("");
    setError(problem);
    if (!problem) return;
    shakeX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }

  return (
    <View className="gap-4">
      <Animated.View
        style={shakeStyle}
        className="flex-row justify-center gap-3"
        accessible
        accessibilityLabel={`${pin.length} ${pin.length === 1 ? "digit" : "digits"} entered`}
      >
        {Array.from({ length: KIDS_PIN_MAX_LENGTH }, (_, i) => (
          <View key={i} className={`h-4 w-4 rounded-full ${i < pin.length ? "bg-primary" : "bg-secondary"}`} />
        ))}
      </Animated.View>

      {locked ? (
        <Text className="text-center text-destructive">{lockedMessage ?? "Try again shortly"}</Text>
      ) : (
        error && <Text className="text-center text-destructive">{error}</Text>
      )}

      <View className="gap-2">
        {KEYPAD.map((row) => (
          <View key={row.join()} testID="keypad-row" className="flex-row justify-center gap-4">
            {row.map((key) =>
              key ? (
                <Pressable
                  key={key}
                  onPress={() => handleKeyPress(key)}
                  disabled={locked}
                  accessibilityRole="button"
                  accessibilityLabel={key === "⌫" ? "Backspace" : `Digit ${key}`}
                  className="h-[56px] w-[56px] items-center justify-center rounded-full bg-secondary"
                >
                  <Text className="text-xl text-foreground">{key}</Text>
                </Pressable>
              ) : (
                <View key="blank" className="h-[56px] w-[56px]" />
              ),
            )}
          </View>
        ))}
      </View>

      <Pressable
        onPress={confirm}
        disabled={!canConfirm}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canConfirm }}
        className={`items-center justify-center rounded-md py-4 ${canConfirm ? "bg-primary" : "bg-secondary"}`}
        style={{ minHeight: 56 }}
      >
        <Text className={`text-lg font-medium ${canConfirm ? "text-primary-foreground" : "text-muted-foreground"}`}>
          Confirm
        </Text>
      </Pressable>
    </View>
  );
}
