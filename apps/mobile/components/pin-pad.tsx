import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { KIDS_PIN_MAX_LENGTH, KIDS_PIN_MIN_LENGTH } from "@home-cms/shared";

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

// Shared by PinExitSheet (exiting Kids Mode) and RedeemPinSheet (cashing
// out a reward/payout) — same animated dot-progress + numeric keypad,
// different action on Confirm. A PIN has 4 to 6 digits, so the pad never
// submits by itself: it would try the first 4 digits of a longer PIN.
export function PinPad({
  onSubmit,
  wrongTries,
  locked,
  lockedMessage,
}: {
  onSubmit: (pin: string) => void;
  /** Wrong PINs so far. The pad shakes each time this goes up. */
  wrongTries: number;
  locked?: boolean;
  lockedMessage?: string;
}) {
  const [pin, setPin] = useState("");
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (wrongTries > 0) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-10, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
    }
  }, [wrongTries, shakeX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  function handleKeyPress(key: string) {
    if (locked) return;
    if (key === "⌫") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (key === "") return;
    setPin((p) => (p.length < KIDS_PIN_MAX_LENGTH ? p + key : p));
  }

  const canConfirm = pin.length >= KIDS_PIN_MIN_LENGTH && !locked;

  function confirm() {
    if (!canConfirm) return;
    setPin("");
    onSubmit(pin);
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
        wrongTries > 0 && <Text className="text-center text-destructive">Incorrect PIN, try again</Text>
      )}

      <View className="flex-row flex-wrap justify-center">
        {KEYPAD.map((key, i) => (
          <Pressable
            key={i}
            onPress={() => handleKeyPress(key)}
            disabled={!key || locked}
            accessibilityRole="button"
            accessibilityLabel={key === "⌫" ? "Backspace" : `Digit ${key}`}
            className="m-1 h-16 w-16 items-center justify-center rounded-full bg-secondary"
            style={{ minWidth: 56, minHeight: 56 }}
          >
            <Text className="text-xl text-foreground">{key}</Text>
          </Pressable>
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
