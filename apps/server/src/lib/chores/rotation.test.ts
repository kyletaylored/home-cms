import { describe, it, expect } from "vitest";
import {
  getRotationMemberIds,
  mondayOfIsoDate,
  resolveCurrentTurnMemberId,
  sortAssignmentsByTurnOrder,
} from "./rotation";

const a = (id: string, memberId: string, turnOrder: number) => ({ id, memberId, turnOrder });

describe("chores rotation helpers", () => {
  describe("sortAssignmentsByTurnOrder", () => {
    it("sorts by turnOrder ascending then id ascending", () => {
      const sorted = sortAssignmentsByTurnOrder([
        a("z-id", "m3", 1),
        a("b-id", "m2", 0),
        a("a-id", "m1", 0),
      ]);
      expect(sorted.map((x) => x.id)).toEqual(["a-id", "b-id", "z-id"]);
    });

    it("returns memberIds in turn order via getRotationMemberIds", () => {
      expect(getRotationMemberIds([a("2", "bob", 1), a("1", "alice", 0)])).toEqual([
        "alice",
        "bob",
      ]);
    });
  });

  describe("mondayOfIsoDate", () => {
    it("returns the same Monday for Monday", () => {
      expect(mondayOfIsoDate("2026-04-06").toISOString().slice(0, 10)).toBe("2026-04-06");
    });

    it("maps Sunday back to the Monday of that ISO week", () => {
      expect(mondayOfIsoDate("2026-04-12").toISOString().slice(0, 10)).toBe("2026-04-06");
    });

    it("maps Wednesday back to Monday", () => {
      expect(mondayOfIsoDate("2026-04-08").toISOString().slice(0, 10)).toBe("2026-04-06");
    });
  });

  describe("resolveCurrentTurnMemberId", () => {
    const team = [a("a2", "bob", 1), a("a1", "alice", 0), a("a3", "cara", 2)];

    it("returns null when rotationMode is none", () => {
      expect(
        resolveCurrentTurnMemberId({ rotationMode: "none", rotationIndex: 1 }, team, "2026-04-06"),
      ).toBeNull();
    });

    it("returns null when fewer than 2 members are assigned", () => {
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 0 },
          [a("a1", "alice", 0)],
          "2026-04-06",
        ),
      ).toBeNull();
    });

    it("cycles through members in turnOrder for per_completion", () => {
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 0 },
          team,
          "2026-04-06",
        ),
      ).toBe("alice");
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 1 },
          team,
          "2026-04-06",
        ),
      ).toBe("bob");
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 2 },
          team,
          "2026-04-06",
        ),
      ).toBe("cara");
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 3 },
          team,
          "2026-04-06",
        ),
      ).toBe("alice");
    });

    it("wraps negative rotationIndex safely", () => {
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: -1 },
          team,
          "2026-04-06",
        ),
      ).toBe("cara");
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: -4 },
          team,
          "2026-04-06",
        ),
      ).toBe("cara");
    });

    it("advances weekly across Monday boundaries and honors rotationIndex offset", () => {
      const chore = {
        rotationMode: "weekly",
        rotationIndex: 0,
        rotationAnchorDate: "2026-04-08", // Wednesday of week 2026-04-06
      };
      // Same week (even Sunday) stays on index 0
      expect(resolveCurrentTurnMemberId(chore, team, "2026-04-12")).toBe("alice");
      // Next Monday advances to index 1
      expect(resolveCurrentTurnMemberId(chore, team, "2026-04-13")).toBe("bob");
      // Two weeks later advances to index 2
      expect(resolveCurrentTurnMemberId(chore, team, "2026-04-20")).toBe("cara");
      // Three weeks later wraps back to index 0
      expect(resolveCurrentTurnMemberId(chore, team, "2026-04-27")).toBe("alice");
      // Before anchor wraps negatively cleanly
      expect(resolveCurrentTurnMemberId(chore, team, "2026-03-30")).toBe("cara");
      // Skip offset adds to weekly index
      expect(
        resolveCurrentTurnMemberId({ ...chore, rotationIndex: 1 }, team, "2026-04-12"),
      ).toBe("bob");
    });

    it("adapts cleanly when a member is removed from rotation", () => {
      const smallerTeam = [a("a1", "alice", 0), a("a3", "cara", 2)];
      expect(
        resolveCurrentTurnMemberId(
          { rotationMode: "per_completion", rotationIndex: 5 },
          smallerTeam,
          "2026-04-06",
        ),
      ).toBe("cara");
    });
  });
});
