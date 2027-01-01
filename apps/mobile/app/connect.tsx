import { useState } from "react";
import { View, Text, TextInput, Pressable, Modal, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useTheme } from "@/components/theme-provider";
import { ErrorMessage } from "@/components/error-message";
import { checkServerHealth, loginToServer, SECURE_STORE_KEYS } from "@/lib/api/client";
import { useChildLogin } from "@/lib/hooks/use-child-login";
import { useKidSession } from "@/lib/hooks/use-kid-session";
import { useKidsMode } from "@/lib/hooks/use-kids-mode";
import { useResetTo } from "@/lib/hooks/use-reset-to";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { useSignedIn } from "@/lib/hooks/use-signed-in";
import { useThemeSettings } from "@/lib/hooks/use-theme-settings";

export default function ConnectScreen() {
  const { colors, mode } = useTheme();
  const resetTo = useResetTo();
  const kidsModeOn = useKidsMode((s) => s.on);
  const signedIn = useSignedIn((s) => s.signedIn);
  // Still known when an admin signed this device out.
  const [serverUrl, setServerUrl] = useState(useSignedIn.getState().serverUrl ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  async function handleConnect() {
    setError(null);
    setConnecting(true);
    try {
      const reachable = await checkServerHealth(serverUrl);
      if (!reachable) {
        setError("Server not reachable");
        return;
      }

      const result = await loginToServer(serverUrl, username, password);
      if (!result.success) {
        setError(
          result.error === "unreachable" ? "Server not reachable" : "Wrong username or password",
        );
        return;
      }

      try {
        await useChildLogin.getState().check();
      } catch {
        // Kept, the session would later open the app as someone nobody has checked, without the PIN.
        await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.REFRESH_TOKEN);
        await useSignedIn.getState().refresh();
        setError("The server didn't say whose login this is. Try again, or ask an admin to check it.");
        return;
      }
      // Another household: its theme may not load right away, and the last one's is wrong here.
      if (serverUrl.replace(/\/$/, "") !== useSignedIn.getState().serverUrl) await useThemeSettings.getState().forget();
      useNotifications.getState().forget(); // someone else's, after their session ended
      await useSignedIn.getState().refresh();
      if (useChildLogin.getState().member) {
        resetTo("kids");
        return;
      }
      useKidSession.getState().clear();
      useKidsMode.getState().leave();
      resetTo("(tabs)");
    } finally {
      setConnecting(false);
    }
  }

  async function openScanner() {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScannerOpen(true);
  }

  return (
    <View className="flex-1 items-center justify-center bg-background px-6">
      {/* No dark header on this screen. */}
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View className="w-full max-w-[360px] gap-3 rounded-lg bg-card p-6">
        <Text className="text-center text-2xl font-bold text-foreground">Home CMS</Text>
        <Text className="text-center text-muted-foreground">Connect to your server</Text>

        <ErrorMessage>{error}</ErrorMessage>

        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={colors.mutedForeground}
          placeholder="http://192.168.1.100:4663"
          value={serverUrl}
          onChangeText={setServerUrl}
          autoCapitalize="none"
          keyboardType="url"
        />

        <Pressable
          onPress={openScanner}
          className="items-center rounded-md border border-input bg-card py-2"
          accessibilityRole="button"
        >
          <Text className="text-foreground">Scan QR code</Text>
        </Pressable>

        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={colors.mutedForeground}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />
        <TextInput
          className="rounded-md border border-input bg-card px-3 py-2 text-foreground"
          placeholderTextColor={colors.mutedForeground}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <Pressable
          onPress={handleConnect}
          disabled={connecting || !serverUrl || !username || !password}
          className="items-center rounded-md bg-primary py-3 disabled:opacity-50"
          accessibilityRole="button"
        >
          <Text className="font-medium text-primary-foreground">{connecting ? "Connecting" : "Connect"}</Text>
        </Pressable>

        {kidsModeOn && signedIn && (
          <Pressable
            onPress={() => resetTo("kids")}
            disabled={connecting} // a sign-in that finishes later would open the main app
            className="items-center justify-center"
            style={{ minHeight: 56 }}
            accessibilityRole="button"
          >
            <Text className="text-foreground">Back to Kids Mode</Text>
          </Pressable>
        )}
      </View>

      <Modal visible={scannerOpen} animationType="slide" onRequestClose={() => setScannerOpen(false)}>
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={({ data }) => {
            setServerUrl(data);
            setScannerOpen(false);
          }}
        />
        <SafeAreaView edges={["bottom"]} className="absolute bottom-10 w-full items-center">
          <Pressable
            onPress={() => setScannerOpen(false)}
            className="rounded-md bg-primary px-6 py-3"
            accessibilityRole="button"
          >
            <Text className="font-medium text-primary-foreground">Cancel</Text>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
