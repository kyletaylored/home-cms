import { expect, type APIRequestContext } from "@playwright/test";

/** Calls a tool the way an AI assistant does. */
export async function callTool(request: APIRequestContext, secret: string, name: string, args: object = {}) {
  const res = await postMcp(request, secret, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
  expect(res.status(), `call ${name}`).toBe(200);
  const body = await res.text();
  // One JSON answer, which older versions of the protocol wrap in an event.
  const message = JSON.parse(body.startsWith("{") ? body : /^data: (.*)$/m.exec(body)![1]!);
  expect(message.error, `call ${name}`).toBeUndefined();
  expect(message.result.isError ?? false, `${name}: ${message.result.content[0].text}`).toBe(false);
  return JSON.parse(message.result.content[0].text);
}

export function postMcp(request: APIRequestContext, secret: string, data: object) {
  return request.post("/api/mcp", {
    headers: { authorization: `Bearer ${secret}`, accept: "application/json, text/event-stream" },
    data,
  });
}
