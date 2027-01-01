import { Modal, Pressable, StyleSheet, Text } from "react-native";
import { CameraView } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";

/** The camera over the whole screen, until it sees a QR code. Ask for the permission before it opens. */
export function QrScanner({ visible, onScan, onClose }: { visible: boolean; onScan: (text: string) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <CameraView
        style={StyleSheet.absoluteFill}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={({ data }) => onScan(data)}
      />
      <SafeAreaView edges={["bottom"]} className="absolute bottom-10 w-full items-center">
        <Pressable onPress={onClose} className="rounded-md bg-primary px-6 py-3" accessibilityRole="button">
          <Text className="font-medium text-primary-foreground">Cancel</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
