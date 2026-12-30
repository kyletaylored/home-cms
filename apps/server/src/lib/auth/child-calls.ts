/**
 * Every API call a child's login may make. requireAuth refuses the rest, so a new route stays closed to children until
 * it is added here. Routes that change something also check whose it is.
 */
const CHILD_CALLS = [
  "GET /api/auth/me",
  "POST /api/auth/verify-pin", // a parent types the PIN
  "GET /api/household",
  "GET /api/family-members",
  "GET /api/family-members/:id/balance", // their own
  "GET /api/calendar/unified",
  "GET /api/recipes",
  "GET /api/recipes/:id",
  "GET /api/kids-picks",
  "POST /api/kids-picks", // their own
  "DELETE /api/kids-picks/:id", // their own
  "GET /api/chores/board",
  "POST /api/chores/:id/complete", // their own, or for anyone, when due today
  "DELETE /api/chores/:id/completions/:completionId", // their own
  "GET /api/rewards",
  "POST /api/rewards/:id/redeem", // their own, with the parent PIN
  "GET /api/polls",
  "PUT /api/polls/:id/vote", // their own
  "GET /api/idle-screen",
  "GET /api/photos/:id/image", // not hidden ones
  "GET /api/lists",
  "GET /api/lists/:id",
  "POST /api/lists/:id/items",
  "PATCH /api/lists/:id/items/:itemId", // only ticking
  "DELETE /api/lists/:id/items/:itemId", // only what they added
  "PATCH /api/tasks/:id", // only ticking
  "GET /api/notifications",
  "POST /api/notifications/read-all",
  "POST /api/notifications/:id/read",
];

const CHILD_CALL_PATTERNS = CHILD_CALLS.map((call) => new RegExp(`^${call.replace(/:\w+/g, "[^/]+")}$`));

export function childMayCall(method: string, pathname: string): boolean {
  return CHILD_CALL_PATTERNS.some((pattern) => pattern.test(`${method} ${pathname}`));
}
