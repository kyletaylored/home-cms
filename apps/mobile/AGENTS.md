# apps/mobile

Expo React Native app (SDK 58). Connects to a self-hosted Home CMS server by URL + credentials.

## Structure

- `app/` — file-based routes (Expo Router): `connect.tsx`, `(tabs)/**`, `recipes/**`, `polls/**`, `screens/**`, `kids/**`. Every screen in
  `(tabs)` gets a tab, so one that opens on top of them (`recipes/**`, `polls/**`) lives outside it, in the root stack
- `lib/api/client.ts` — the only place fetch is called; injects auth, retries on 401, times out at 5s (55s for AI)
- `lib/api/schema.ts` — types generated from the server's OpenAPI spec (`pnpm --filter server openapi:generate`); never edit it
- `lib/api/contract.ts` — turns those types into `apiClient`/`useApi` argument and response types
- `lib/cache/local-cache.ts` — expo-sqlite offline cache
- `lib/hooks/**` — `use-api.ts`, `use-tablet-layout.ts`, `use-shopping-checks.ts`
- `lib/hooks/use-theme-settings.ts` — the household's theme, from `GET /household`; asked for each time the app is opened
- `components/theme-provider.tsx` — sets that theme's colours and corners, for classes and for `useTheme()`
- `components/**` — RecipeCard, ComplexityBadge, AvoidanceFlag, ErrorMessage, MemberDot, Switch, QrScanner

## Styling

Plain React Native primitives (`View`, `Text`, `Pressable`, `TextInput`) styled with NativeWind v4
`className` utility classes — not `@gluestack-ui/themed`. The installed Gluestack version's TS types
didn't expose its style-shorthand props (`bg`, `p`, `space`, ...), which made every screen fail to
typecheck; NativeWind was already a hard dependency for this project, so screens standardized on it
instead of chasing exact Gluestack version pins.

Colours come from the household's theme, so never use `THEME.light` or a fixed colour: use a class (`bg-card`), or
`useTheme().colors` for a prop. Give React Native `#rrggbbaa`, not `rgb(0 0 0 / 0.1)`, which it draws as black.

The app is drawn behind the status bar and Android's navigation bar. The tab bar and the headers keep clear of them; a sheet
in a `Modal` needs `statusBarTranslucent navigationBarTranslucent` and `<SafeAreaView edges={["bottom"]}>`, and a full-screen one a plain `<SafeAreaView>`, both from
`react-native-safe-area-context`. A new layout for screens without a tab bar pads its `contentStyle` with
`useSafeAreaInsets().bottom`, as `app/_layout.tsx` does. A `Modal` with a text field also needs `<KeyboardRoom>` around its
content, or Android's keyboard covers the field.

## Upgrading Expo

Expo Go only runs the newest SDK. Run `npx expo install expo@^<version> --fix`, set `react` in the root `package.json` to the same
version as here, then run the tests: `opening-the-app.test.tsx` covers how the router starts and resets.

- Open a section with `useResetTo()`, never `navigation.reset({ index, routes })`: the router ignores a partial state
- Go back to a screen that is already open with `router.dismissTo()`; `router.navigate()` opens it a second time
- Don't tell errors of `fetch` apart by name: Expo's own `fetch` names them differently
- A layout with several screens names its first one in `unstable_settings.anchor`, or the first by name opens
- In tests, `await` every `render`, `fireEvent` and `act`. `await fireEvent.press()` also waits for what the press started, so use
  `withoutWaiting` (`test/without-waiting.ts`) when a request is left unanswered

## Rules

- Never call `fetch` directly from a screen — always go through `apiClient`
- Never write a response type by hand: `apiClient` and `useApi` infer it from the spec, and `ApiData<"get", "/chores/board">` names it
- Kids mode (`app/kids/**`) is a fully isolated navigator — no route may reach `(tabs)/settings`. It stays on across restarts (`lib/hooks/use-kids-mode.ts`): only the PIN, a sign-in, or the server saying a child's login isn't a child's any more may call `leave()`. A child's own login (`lib/hooks/use-child-login.ts`) has nothing else: leaving signs out
- Import all shared types/constants/schemas from `@home-cms/shared`, never redefine them locally
- All interactive components need `accessibilityLabel`/`accessibilityRole`; kids mode touch targets are minimum 56dp
