import { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { apiClient } from "@/lib/api/client";
import { useKidSession } from "@/lib/hooks/use-kid-session";

const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30;
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

export function PinExitSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const clearKidSession = useKidSession((s) => s.clear);
  const [pin, setPin] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [remainingLockSeconds, setRemainingLockSeconds] = useState(0);
  // Set when the server's own PIN limiter (429 PIN_LOCKED) refuses the
  // attempt — that's not a wrong PIN, so it must not read as one.
  const [serverLockMessage, setServerLockMessage] = useState<string | null>(null);
  const shakeX = useSharedValue(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!lockedUntil) return;
    intervalRef.current = setInterval(() => {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockedUntil(null);
        setAttempts(0);
        setRemainingLockSeconds(0);
        if (intervalRef.current) clearInterval(intervalRef.current);
      } else {
        setRemainingLockSeconds(remaining);
      }
    }, 500);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [lockedUntil]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  function triggerShake() {
    shakeX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }

  async function submitPin(candidate: string) {
    if (lockedUntil) return;
    const res = await apiClient.post("/auth/verify-pin", { body: { pin: candidate } });
    if (res.error?.code === "PIN_LOCKED") {
      setPin("");
      setServerLockMessage(res.error.message);
      return;
    }
    setServerLockMessage(null);
    if (res.data?.valid) {
      setPin("");
      setAttempts(0);
      onClose();
      clearKidSession();
      router.replace("/(tabs)/planner");
      return;
    }

    triggerShake();
    setPin("");
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (nextAttempts >= MAX_ATTEMPTS) {
      setLockedUntil(Date.now() + LOCKOUT_SECONDS * 1000);
    }
  }

  function handleKeyPress(key: string) {
    if (lockedUntil) return;
    if (key === "⌫") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (key === "") return;
    const next = pin + key;
    setPin(next);
    if (next.length >= 4) {
      submitPin(next);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-foreground/40">
        <View className="gap-4 rounded-t-lg border-t border-border bg-card p-6">
          <Text className="text-center text-lg font-semibold text-foreground">Enter parent PIN</Text>

          <Animated.View style={shakeStyle} className="flex-row justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                className={`h-4 w-4 rounded-full ${i < pin.length ? "bg-primary" : "bg-secondary"}`}
              />
            ))}
          </Animated.View>

          {serverLockMessage ? (
            <Text className="text-center text-destructive">{serverLockMessage}</Text>
          ) : lockedUntil ? (
            <Text className="text-center text-destructive">Try again in {remainingLockSeconds}s</Text>
          ) : (
            attempts > 0 && <Text className="text-center text-destructive">Incorrect PIN, try again</Text>
          )}

          <View className="flex-row flex-wrap justify-center">
            {KEYPAD.map((key, i) => (
              <Pressable
                key={i}
                onPress={() => handleKeyPress(key)}
                disabled={!key || !!lockedUntil}
                accessibilityRole="button"
                accessibilityLabel={key === "⌫" ? "Backspace" : `Digit ${key}`}
                className="m-1 h-16 w-16 items-center justify-center rounded-full bg-secondary"
                style={{ minWidth: 56, minHeight: 56 }}
              >
                <Text className="text-xl text-foreground">{key}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable onPress={onClose} className="items-center py-2">
            <Text className="text-muted-foreground">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
