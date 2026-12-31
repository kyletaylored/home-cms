import { act, renderHook } from "@testing-library/react-native";
import { useApi } from "../use-api";

jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn(async () => "http://home") }));
jest.mock("@/lib/cache/local-cache", () => ({ getCacheAge: async () => null }));

/** Requests wait here until a test answers them, by the week they asked for. */
const waiting = new Map<string, (plan: unknown) => void>();
globalThis.fetch = jest.fn(
  (url: string) =>
    new Promise((resolve) =>
      waiting.set(url.split("week_start=")[1]!, (data) => resolve({ status: 200, json: async () => ({ data, error: null }) })),
    ),
) as unknown as typeof fetch;

const answer = (week: string) => act(async () => waiting.get(week)!({ id: week }));

it("drops last week's plan when it arrives after the week changed", async () => {
  const { result, rerender } = await renderHook(
    ({ week }: { week: string }) => useApi("/meal-plans", { query: { week_start: week } }),
    { initialProps: { week: "2026-12-07" } },
  );
  await act(async () => {});
  await answer("2026-12-07");
  expect(result.current.data?.id).toBe("2026-12-07");

  // A refresh of the old week is still on its way when the new week starts.
  await act(() => void result.current.refetch());
  await act(async () => {});
  await rerender({ week: "2026-12-14" });
  await act(async () => {});
  expect(result.current.data).toBeNull();

  await answer("2026-12-14");
  await answer("2026-12-07");
  expect(result.current.data?.id).toBe("2026-12-14");
  expect(result.current.loading).toBe(false);
});
