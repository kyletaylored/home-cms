import { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PinPad } from "@/components/pin-pad";
import { apiClient } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { disconnect } from "@/lib/disconnect";
import { useKidSession } from "@/lib/hooks/use-kid-session";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useResetTo } from "@/lib/hooks/use-reset-to";

const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30;

// A child can be holding the tablet, so this sheet words each problem itself and never shows the server's own text.
function problemMessage(code: string): string {
  if (code === "PIN_LOCKED") return "Too many incorrect PIN attempts. Try again later.";
  if (code === "UNAUTHORIZED") return "The app is signed out, so the PIN can't be checked.";
  return "The PIN couldn't be checked. Try again.";
}

export function PinExitSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const resetTo = useResetTo();
  const ownLogin = useChildLogin((s) => s.member !== null);
  const clearKidSession = useKidSession((s) => s.clear);
  const leaveKidsMode = useKidsMode((s) => s.leave);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [remainingLockSeconds, setRemainingLockSeconds] = useState(0);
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

  async function submitPin(pin: string): Promise<string | null> {
    const res = await apiClient.post("/auth/verify-pin", { body: { pin } });
    // The server's own PIN limiter (429 PIN_LOCKED), a session that ended: not a wrong PIN, so it doesn't count as one.
    if (res.error) return problemMessage(res.error.code);
    if (res.data?.valid) {
      setAttempts(0);
      onClose();
      // Nothing outside Kids Mode works for a child's own login, so leaving it signs out.
      if (ownLogin) {
        await disconnect();
        return null;
      }
      clearKidSession();
      leaveKidsMode();
      resetTo("(tabs)");
      return null;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (nextAttempts >= MAX_ATTEMPTS) {
      setLockedUntil(Date.now() + LOCKOUT_SECONDS * 1000);
    }
    return "Incorrect PIN, try again";
  }

  // The way out when the PIN can't be checked: none is set, the session ended, or the server moved.
  function signInInstead() {
    onClose();
    resetTo("connect");
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-scrim">
        <SafeAreaView edges={["bottom"]} className="rounded-t-lg border-t border-border bg-card">
          <View className="gap-4 p-6">
            <Text className="text-center text-xl font-bold text-foreground">Enter parent PIN</Text>

            <PinPad
              onSubmit={submitPin}
              locked={!!lockedUntil}
              lockedMessage={`Try again in ${remainingLockSeconds}s`}
            />

            <Pressable
              onPress={signInInstead}
              accessibilityRole="button"
              className="items-center justify-center"
              style={{ minHeight: 56 }}
            >
              <Text className="text-foreground">Sign in instead</Text>
            </Pressable>

            <Pressable onPress={onClose} className="items-center py-2">
              <Text className="text-muted-foreground">Cancel</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
