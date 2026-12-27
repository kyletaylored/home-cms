import { ASSISTANT_PERMISSIONS, type AssistantPermission } from "@home-cms/shared";

// What Settings calls an assistant's permissions. No server imports: Client Components use this.

export type AccessLevel = "none" | "read" | "write";

export const ACCESS_AREAS = [
  { id: "calendar", label: "Calendar" },
  { id: "meals", label: "Meal plan" },
  { id: "recipes", label: "Recipes" },
  { id: "lists", label: "Shopping and lists" },
  { id: "tasks", label: "Tasks" },
  { id: "chores", label: "Chores" },
  { id: "balances", label: "Points and money" },
] as const;

export type AccessArea = (typeof ACCESS_AREAS)[number]["id"];

export interface Access {
  levels: Record<AccessArea, AccessLevel>;
  canDelete: boolean;
}

function has(permissions: readonly AssistantPermission[], permission: string): boolean {
  return (permissions as readonly string[]).includes(permission);
}

/** The levels an area can have. Calendar and balances can only be read. */
export function levelsOf(area: AccessArea): AccessLevel[] {
  return has(ASSISTANT_PERMISSIONS, `${area}:write`) ? ["none", "read", "write"] : ["none", "read"];
}

export function toAccess(permissions: readonly AssistantPermission[]): Access {
  const levelOf = (area: AccessArea): AccessLevel =>
    has(permissions, `${area}:write`) ? "write" : has(permissions, `${area}:read`) ? "read" : "none";
  return {
    levels: Object.fromEntries(ACCESS_AREAS.map(({ id }) => [id, levelOf(id)])) as Record<AccessArea, AccessLevel>,
    canDelete: has(permissions, "delete"),
  };
}

export function toPermissions({ levels, canDelete }: Access): AssistantPermission[] {
  const canChangeSomething = Object.values(levels).includes("write");
  return ASSISTANT_PERMISSIONS.filter((permission) => {
    if (permission === "delete") return canDelete && canChangeSomething;
    const [area, action] = permission.split(":") as [AccessArea, "read" | "write"];
    return levels[area] === "write" || levels[area] === action;
  });
}

function labels(areas: readonly { label: string }[]): string {
  return areas.map(({ label }) => label.toLowerCase()).join(", ");
}

/** For example "Can change: recipes, tasks. Can see: calendar". */
export function describeAccess(permissions: readonly AssistantPermission[]): string {
  const { levels, canDelete } = toAccess(permissions);
  const changes = ACCESS_AREAS.filter(({ id }) => levels[id] === "write");
  const sees = ACCESS_AREAS.filter(({ id }) => levels[id] === "read");
  const parts = [
    changes.length > 0 && `change${canDelete ? " and delete" : ""}: ${labels(changes)}`,
    sees.length > 0 && `see: ${labels(sees)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `Can ${parts.join(". Can ")}` : "Can't do anything";
}

/** Areas where the connection was given more than its member's role allows now. */
export function describeWithheld(
  permissions: readonly AssistantPermission[],
  effective: readonly AssistantPermission[],
): string | null {
  const given = toAccess(permissions).levels;
  const real = toAccess(effective).levels;
  const withheld = ACCESS_AREAS.filter(({ id }) => given[id] !== real[id]);
  return withheld.length > 0 ? labels(withheld) : null;
}
