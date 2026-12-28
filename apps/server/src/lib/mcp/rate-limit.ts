// Requests per connection. In memory, like the other limiters: one container, short-lived, and gone after a restart.
// An assistant planning a week makes a few dozen calls, so this only stops one that is stuck in a loop or misused.
export const MCP_LIMIT = { windowMs: 60_000, requests: 120 } as const;

const globalKey = Symbol.for("home-cms.mcpLimiter");
type Windows = Map<string, { startedAt: number; count: number }>;

function windows(): Windows {
  const g = globalThis as unknown as Record<symbol, Windows | undefined>;
  return (g[globalKey] ??= new Map());
}

/** Counts a request. Returns the seconds to wait if the connection is over its limit, or 0. */
export function takeMcpRequest(connectionId: string, now = Date.now()): number {
  const all = windows();
  for (const [id, window] of all) {
    if (now - window.startedAt >= MCP_LIMIT.windowMs) all.delete(id);
  }
  const window = all.get(connectionId) ?? { startedAt: now, count: 0 };
  all.set(connectionId, window);
  if (window.count >= MCP_LIMIT.requests) {
    return Math.max(1, Math.ceil((window.startedAt + MCP_LIMIT.windowMs - now) / 1000));
  }
  window.count += 1;
  return 0;
}

/** For tests. */
export function resetMcpLimiter() {
  windows().clear();
}
