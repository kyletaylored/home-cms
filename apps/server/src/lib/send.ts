/** Sends a request and gives back its data, or the message to show. */
export async function send<T>(url: string, method: string, body?: unknown): Promise<{ data: T } | { problem: string }> {
  const res = await fetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => null);
  const answer = await res?.json().catch(() => null);
  return res?.ok && answer ? { data: answer.data } : { problem: answer?.error?.message ?? "Couldn't reach the server. Try again" };
}
