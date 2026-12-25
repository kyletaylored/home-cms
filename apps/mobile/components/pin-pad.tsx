import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

// Shared by PinExitSheet (exiting Kids Mode) and RedeemPinSheet (cashing
// out a reward/payout) — same animated dot-progress + numeric keypad,
// different action once 4 digits are entered.
export function PinPad({
  onSubmit,
  incorrect,
  locked,
  lockedMessage,
}: {
  onSubmit: (pin: string) => void;
  incorrect: boolean;
  locked?: boolean;
  lockedMessage?: string;
}) {
  const [pin, setPin] = useState("");
  const shakeX = useSharedValue(0);
  const prevIncorrect = useRef(incorrect);

  useEffect(() => {
    if (incorrect && !prevIncorrect.current) {
      shakeX.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-10, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
      setPin("");
    }
    prevIncorrect.current = incorrect;
  }, [incorrect, shakeX]);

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
    const next = pin + key;
    setPin(next);
    if (next.length >= 4) {
      onSubmit(next);
    }
  }

  return (
    <View className="gap-4">
      <Animated.View style={shakeStyle} className="flex-row justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className={`h-4 w-4 rounded-full ${i < pin.length ? "bg-primary" : "bg-secondary"}`} />
        ))}
      </Animated.View>

      {locked ? (
        <Text className="text-center text-destructive">{lockedMessage ?? "Try again shortly"}</Text>
      ) : (
        incorrect && <Text className="text-center text-destructive">Incorrect PIN, try again</Text>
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
    </View>
  );
}
