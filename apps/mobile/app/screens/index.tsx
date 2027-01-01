import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Alert, AppState, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { useCameraPermissions } from "expo-camera";
import { formatPairingCode, readPairingCode, type Device, type DeviceRequest } from "@home-cms/shared";
import { ErrorMessage } from "@/components/error-message";
import { QrScanner } from "@/components/qr-scanner";
import { useTheme } from "@/components/theme-provider";
import { apiClient, ApiOfflineError } from "@/lib/api/client";
import { loadTimeZone } from "@/lib/household-dates";
import { useSignedIn } from "@/lib/hooks/use-signed-in";

/** How often to look whether an approved tablet has opened Home. */
const POLL_MS = 3_000;
const LOST = "The server didn't answer. Try again.";
const MAYBE = "The server didn't answer, so it may still have worked. Look at the tablet before you try again.";
const NOT_ALLOWED = "Only a family manager or an admin can set up kitchen screens.";

function statusLine(device: Device, timeZone: string | undefined): string {
  if (device.status === "pending") return "Waiting for the tablet";
  if (device.status === "expired" || !device.lastSeenAt) return "It was never opened on a tablet";
  const seen = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(device.lastSeenAt));
  return `Last used ${seen}`;
}

/** Kitchen screens that work without a login: approves the code a tablet shows, and removes screens. */
export default function ScreensScreen() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [timeZone, setTimeZone] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // An answer from before a change made here would undo it.
  const latest = useRef(0);
  const load = useCallback(async () => {
    const current = ++latest.current;
    const [res, zone] = await Promise.all([apiClient.get("/devices").catch(() => null), loadTimeZone().catch(() => null)]);
    if (current !== latest.current) return;
    setTimeZone(zone ?? undefined);
    if (res?.data) {
      setDevices(res.data);
      setError(null);
    } else {
      setError(
        res?.error?.code === "FORBIDDEN"
          ? NOT_ALLOWED
          : "The screens couldn't be loaded. Try again later.",
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") load();
      });
      return () => subscription.remove();
    }, [load]),
  );

  const waiting = devices?.some((device) => device.status === "pending") ?? false;
  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    // The next one only after this one's answer, which a slow server could otherwise never give in time.
    const next = () => {
      timer = setTimeout(async () => {
        await load();
        if (!stopped) next();
      }, POLL_MS);
    };
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting, load]);

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function remove(device: Device) {
    const res = await apiClient.delete("/devices/{id}", { path: { id: device.id } }).catch(() => null);
    if (!res || (res.error && res.error.code !== "NOT_FOUND")) {
      Alert.alert(`${device.name} couldn't be removed`, "Try again later.");
    }
    await load();
  }

  const askToRemove = (device: Device) =>
    Alert.alert(`Remove ${device.name}?`, "It stops working at once. To use that tablet again, set it up again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void remove(device) },
    ]);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4"
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {devices && <AddScreen onAdded={load} />}
      <ErrorMessage>{error}</ErrorMessage>
      {!devices && !error && <Text className="text-muted-foreground">Loading screens</Text>}
      {devices && devices.length > 0 && (
        <View className="gap-1 rounded-lg bg-card p-4">
          <Text className="font-medium text-foreground">Your screens</Text>
          {devices.map((device) => (
            <View key={device.id} className="flex-row items-center gap-3 py-2">
              <View className="flex-1">
                <Text className="text-foreground">{device.name}</Text>
                <Text className="text-sm text-muted-foreground">{statusLine(device, timeZone)}</Text>
              </View>
              <Pressable
                onPress={() => askToRemove(device)}
                className="justify-center rounded-md border border-border px-4"
                style={{ minHeight: 44 }}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${device.name}`}
              >
                <Text className="font-medium text-destructive">Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** Finds the tablet that shows a code, then names and approves it. */
function AddScreen({ onAdded }: { onAdded: () => Promise<void> }) {
  const { colors } = useTheme();
  const serverUrl = useSignedIn((s) => s.serverUrl);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [typed, setTyped] = useState("");
  const [request, setRequest] = useState<DeviceRequest | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const lost = useRef(false);

  /** One at a time: the camera reports the same code many times a second. */
  async function once(action: () => Promise<void>) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    await action();
    sending.current = false;
    setBusy(false);
  }

  const find = (text: string) =>
    once(async () => {
      const code = readPairingCode(text);
      if (!code) return setError("That isn't a code from a tablet. Open the address above on the tablet first.");
      try {
        const res = await apiClient.get("/devices/requests/{code}", { path: { code } });
        if (res.data) {
          lost.current = false;
          setRequest(res.data);
        } else if (res.error?.code === "FORBIDDEN") setError(NOT_ALLOWED);
        else setError(res.error?.code === "NOT_FOUND" ? "No tablet is waiting with this code. Show a new one on the tablet." : LOST);
      } catch (e) {
        // An older server answers with a web page.
        const old = e instanceof ApiOfflineError && e.reason === "bad-answer";
        setError(old ? "Your server can't do this yet. Update Home CMS on it first." : LOST);
      }
    });

  const approve = (code: string) =>
    once(async () => {
      if (!name.trim()) return setError("Enter a name.");
      try {
        const res = await apiClient.post("/devices/requests/{code}/approve", { path: { code }, body: { name: name.trim() } });
        if (res.error) {
          const gone = res.error.code === "NOT_FOUND";
          if (gone) setRequest(null);
          if (gone) setError(lost.current ? MAYBE : "The code has expired. Show a new one on the tablet.");
          else setError(res.error.code === "FORBIDDEN" ? NOT_ALLOWED : LOST);
          return;
        }
      } catch (e) {
        lost.current ||= e instanceof ApiOfflineError && e.reason !== "unreachable";
        setError(lost.current ? MAYBE : LOST);
        await onAdded();
        return;
      }
      setRequest(null);
      setName("");
      setTyped("");
      await onAdded();
    });

  async function openCamera() {
    setError(null);
    if (!permission?.granted && !(await requestPermission()).granted) {
      return setError("The app may not use the camera. Type the code instead.");
    }
    setScanning(true);
  }

  if (request) {
    return (
      <View className="gap-3 rounded-lg bg-card p-4">
        <View className="items-center gap-1 rounded-md bg-background p-4">
          <Text className="text-sm text-muted-foreground">{request.deviceLabel}</Text>
          <Text className="text-3xl font-semibold text-foreground">{formatPairingCode(request.code)}</Text>
        </View>
        <Text className="text-muted-foreground">
          Only continue if the tablet in front of you shows this code. It will see your family&apos;s plans without signing in.
        </Text>
        <TextInput
          className="rounded-md border border-input bg-card px-3 text-foreground"
          style={{ minHeight: 44 }}
          placeholder="Kitchen tablet"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Screen name"
          value={name}
          onChangeText={setName}
          maxLength={80}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <Button label={busy ? "Setting up" : "Set up this screen"} disabled={busy} onPress={() => void approve(request.code)} />
        <Button
          label="Cancel"
          quiet
          disabled={busy}
          onPress={() => {
            setRequest(null);
            setError(null);
          }}
        />
      </View>
    );
  }

  return (
    <View className="gap-3 rounded-lg bg-card p-4">
      <Text className="font-medium text-foreground">Set up a tablet</Text>
      <Text className="text-muted-foreground">
        Open <Text className="font-medium text-foreground">{serverUrl}/pair</Text> in the tablet&apos;s browser. Then scan the
        code it shows.
      </Text>
      <Button label="Scan the code" disabled={busy} onPress={() => void openCamera()} />
      <View className="flex-row gap-2">
        <TextInput
          className="flex-1 rounded-md border border-input bg-card px-3 text-foreground"
          style={{ minHeight: 44 }}
          placeholder="Or type it: ABC-123"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Code on the tablet"
          autoCapitalize="characters"
          autoCorrect={false}
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={() => void find(typed)}
        />
        <Button label="Next" quiet disabled={busy || !typed.trim()} onPress={() => void find(typed)} />
      </View>
      <ErrorMessage>{error}</ErrorMessage>
      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onScan={(text) => {
          setScanning(false);
          void find(text);
        }}
      />
    </View>
  );
}

function Button({ label, onPress, disabled, quiet }: { label: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`items-center justify-center rounded-md px-4 disabled:opacity-50 ${quiet ? "border border-input bg-card" : "bg-primary"}`}
      style={{ minHeight: 44 }}
      accessibilityRole="button"
    >
      <Text className={`font-medium ${quiet ? "text-foreground" : "text-primary-foreground"}`}>{label}</Text>
    </Pressable>
  );
}
