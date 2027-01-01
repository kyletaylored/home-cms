import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { memberTint, THEME, type ChoreBoardItem } from "@home-cms/shared";
import { ChoreTile } from "@/components/chore-tile";

jest.mock("@/components/theme-provider", () => ({
  useTheme: () => ({ mode: "light", colors: jest.requireActual("@home-cms/shared").THEME.light }),
}));

const item = (done: boolean) => ({ done, chore: { name: "Make bed", icon: "🛏️" } }) as ChoreBoardItem;
const fill = () => StyleSheet.flatten(screen.getByRole("button").props.style).backgroundColor;

describe("ChoreTile", () => {
  it("is filled with its owner's colour until it is done", async () => {
    const { rerender } = await render(<ChoreTile item={item(false)} color="#4c78a6" label="Make bed" onPress={jest.fn()} />);
    expect(fill()).toBe(memberTint("#4c78a6", THEME.light.card, "light"));
    await rerender(<ChoreTile item={item(true)} color="#4c78a6" label="Make bed" onPress={jest.fn()} />);
    expect(fill()).toBeUndefined();
    expect(screen.getByLabelText("Make bed, done")).toBeTruthy();
  });
});
