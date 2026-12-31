import React from "react";
import { render, screen } from "@testing-library/react-native";
import { AvoidanceFlagList } from "../avoidance-flag";

describe("AvoidanceFlagList", () => {
  it("renders nothing when there are no flags", async () => {
    const { toJSON } = await render(<AvoidanceFlagList flags={[]} />);
    expect(toJSON()).toBeNull();
  });

  it("renders a flag for each avoidance", async () => {
    await render(
      <AvoidanceFlagList
        flags={[
          { memberId: "1", memberName: "Kid 1", avoidanceValue: "shrimp", severity: "avoid" },
          { memberId: "2", memberName: "Kid 2", avoidanceValue: "mushroom", severity: "dislike" },
        ]}
      />,
    );
    expect(screen.getByText("Kid 1: shrimp")).toBeTruthy();
    expect(screen.getByText("Kid 2: mushroom")).toBeTruthy();
    expect(screen.getByLabelText("Kid 1 avoids shrimp")).toBeTruthy();
    expect(screen.getByLabelText("Kid 2 dislikes mushroom")).toBeTruthy();
  });
});
