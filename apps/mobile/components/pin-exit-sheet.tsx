import { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { PinPad } from "@/components/pin-pad";
import { apiClient } from "@/lib/api/client";
import { useKidSession } from "@/lib/hooks/use-kid-session";

const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30;

export function PinExitSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const clearKidSession = useKidSession((s) => s.clear);
  const [attempts, setAttempts] = useState(0);
  const checking = useRef(false);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [remainingLockSeconds, setRemainingLockSeconds] = useState(0);
  // Set when the server's own PIN limiter (429 PIN_LOCKED) refuses the
  // attempt — that's not a wrong PIN, so it must not read as one.
  const [serverLockMessage, setServerLockMessage] = useState<string | null>(null);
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

  async function submitPin(candidate: string) {
    if (lockedUntil || checking.current) return;
    checking.current = true;
    const res = await apiClient
      .post("/auth/verify-pin", { body: { pin: candidate } })
      .finally(() => (checking.current = false));
    if (res.error?.code === "PIN_LOCKED") {
      setServerLockMessage(res.error.message);
      return;
    }
    setServerLockMessage(null);
    if (res.data?.valid) {
      setAttempts(0);
      onClose();
      clearKidSession();
      router.replace("/(tabs)/planner");
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (nextAttempts >= MAX_ATTEMPTS) {
      setLockedUntil(Date.now() + LOCKOUT_SECONDS * 1000);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-foreground/40">
        <View className="gap-4 rounded-t-lg border-t border-border bg-card p-6">
          <Text className="text-center text-lg font-semibold text-foreground">Enter parent PIN</Text>

          {serverLockMessage && <Text className="text-center text-destructive">{serverLockMessage}</Text>}
          <PinPad
            onSubmit={submitPin}
            wrongTries={serverLockMessage ? 0 : attempts}
            locked={!!lockedUntil}
            lockedMessage={`Try again in ${remainingLockSeconds}s`}
          />

          <Pressable onPress={onClose} className="items-center py-2">
            <Text className="text-muted-foreground">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
