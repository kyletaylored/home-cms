import { Modal, View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PinPad } from "@/components/pin-pad";

/** Why a redemption was refused, in our own words: the server's text isn't meant for the screen. */
export function redeemProblem(code: string, balance: string): string {
  if (code === "FORBIDDEN") return "Incorrect PIN, try again";
  if (code === "PIN_LOCKED") return "Too many incorrect PIN attempts. Try again later.";
  return `That couldn't be redeemed. Check ${balance} and try again.`;
}

// PIN entry for the "spend" side of the bank (redeem a reward, record a
// cash payout) — reuses PinPad's keypad, but wires straight to the caller's
// async action instead of the fixed verify-then-exit-Kids-Mode flow
// PinExitSheet has.
export function RedeemPinSheet({
  visible,
  title,
  hint = "Enter the household PIN to confirm",
  onSubmit,
  onClose,
}: {
  visible: boolean;
  title: string;
  hint?: string;
  onSubmit: (pin: string) => Promise<string | null>;
  onClose: () => void;
}) {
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
            <Text className="text-center text-xl font-bold text-foreground">{title}</Text>
            <Text className="text-center text-sm text-muted-foreground">{hint}</Text>
            <PinPad onSubmit={onSubmit} />
            <Pressable onPress={onClose} className="items-center py-2" style={{ minHeight: 56, justifyContent: "center" }}>
              <Text className="text-muted-foreground">Cancel</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
