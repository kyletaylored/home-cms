import { useState } from "react";
import { Modal, View, Text, Pressable } from "react-native";
import { PinPad } from "@/components/pin-pad";

// PIN entry for the "spend" side of the bank (redeem a reward, record a
// cash payout) — reuses PinPad's keypad, but wires straight to the caller's
// async action instead of the fixed verify-then-exit-Kids-Mode flow
// PinExitSheet has.
export function RedeemPinSheet({
  visible,
  title,
  onSubmit,
  onClose,
}: {
  visible: boolean;
  title: string;
  onSubmit: (pin: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [incorrect, setIncorrect] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(pin: string) {
    if (submitting) return;
    setSubmitting(true);
    const ok = await onSubmit(pin);
    setSubmitting(false);
    if (ok) {
      setIncorrect(false);
    } else {
      setIncorrect(true);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-foreground/40">
        <View className="gap-4 rounded-t-lg border-t border-border bg-card p-6">
          <Text className="text-center text-lg font-semibold text-foreground">{title}</Text>
          <Text className="text-center text-sm text-muted-foreground">Enter the household PIN to confirm</Text>
          <PinPad onSubmit={handleSubmit} incorrect={incorrect} />
          <Pressable onPress={onClose} className="items-center py-2" style={{ minHeight: 56, justifyContent: "center" }}>
            <Text className="text-muted-foreground">Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
