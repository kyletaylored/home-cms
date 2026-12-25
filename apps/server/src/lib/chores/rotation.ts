import type { ChoreRotationMode } from "@home-cms/shared";

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

export interface RotatableChore {
  rotationMode?: string | null;
  rotationIndex?: number | null;
  rotationAnchorDate?: string | null;
}

export interface RotatableAssignment {
  id: string;
  memberId: string;
  turnOrder?: number | null;
}

export function sortAssignmentsByTurnOrder<T extends RotatableAssignment>(
  assignments: readonly T[],
): T[] {
  return assignments.slice().sort((a, b) => {
    const orderDiff = (a.turnOrder ?? 0) - (b.turnOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return a.id.localeCompare(b.id);
  });
}

export function getRotationMemberIds(assignments: readonly RotatableAssignment[]): string[] {
  return sortAssignmentsByTurnOrder(assignments).map((a) => a.memberId);
}

export function mondayOfIsoDate(isoDate: string): Date {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    const fallback = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const offset = (fallback.getUTCDay() + 6) % 7;
    fallback.setUTCDate(fallback.getUTCDate() - offset);
    return fallback;
  }
  const offset = (date.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  date.setUTCDate(date.getUTCDate() - offset);
  return date;
}

function wrapIndex(value: number, length: number): number {
  return ((value % length) + length) % length;
}

export function resolveCurrentTurnMemberId(
  chore: RotatableChore,
  assignments: readonly RotatableAssignment[],
  todayIso: string,
): string | null {
  const mode = (chore.rotationMode ?? "none") as ChoreRotationMode;
  if (mode === "none" || assignments.length < 2) return null;

  const sorted = sortAssignmentsByTurnOrder(assignments);
  const len = sorted.length;
  const baseIndex = chore.rotationIndex ?? 0;

  if (mode === "per_completion") {
    const idx = wrapIndex(baseIndex, len);
    return sorted[idx]!.memberId;
  }

  if (mode === "weekly") {
    const anchorMonday = mondayOfIsoDate(chore.rotationAnchorDate ?? todayIso);
    const todayMonday = mondayOfIsoDate(todayIso);
    const weeksElapsed = Math.floor(
      (todayMonday.getTime() - anchorMonday.getTime()) / MS_PER_WEEK,
    );
    const idx = wrapIndex(weeksElapsed + baseIndex, len);
    return sorted[idx]!.memberId;
  }

  return null;
}
