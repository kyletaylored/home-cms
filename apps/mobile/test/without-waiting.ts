import { act } from "@testing-library/react-native";

/**
 * Fires an event without waiting for what it starts. `await fireEvent.press(…)` also waits for the promise of the
 * `onPress`, so it would hang on a request that a test leaves unanswered.
 */
export const withoutWaiting = (fire: () => Promise<unknown>) =>
  act(async () => {
    void fire();
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
