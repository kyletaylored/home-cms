import { type NextRequest } from "next/server";
import { authenticateConnection } from "@/lib/mcp/connections";
import { takeMcpRequest } from "@/lib/mcp/rate-limit";
import { serveMcp } from "@/lib/mcp/server";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;

/** The body as text, or null as soon as it is larger than allowed, whatever Content-Length says. */
async function readBody(request: NextRequest): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString("utf8");
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

/** Browsers send Origin. A page from another address has no business here (the MCP spec asks for this check). */
function isForeignOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const hosts = [request.headers.get("x-forwarded-host")?.split(",")[0]?.trim(), request.headers.get("host")];
  return !URL.canParse(origin) || !hosts.includes(new URL(origin).host);
}

// The MCP endpoint. It takes a connection's secret and nothing else: not a login, and never a cookie, so a web page
// open in the same browser can't use someone's session here. Errors before the protocol starts use the API's usual
// envelope. After that, answers are JSON-RPC, as MCP requires.
export async function POST(request: NextRequest) {
  if (isForeignOrigin(request)) return err(ErrorCodes.FORBIDDEN, "Requests from other websites aren't allowed", 403);

  const secret = /^Bearer +(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const session = secret ? await authenticateConnection(secret) : null;
  if (!session) {
    const response = err(ErrorCodes.UNAUTHORIZED, "This connection doesn't exist or was disconnected", 401);
    response.headers.set("WWW-Authenticate", "Bearer");
    return response;
  }

  const wait = takeMcpRequest(session.connectionId);
  if (wait > 0) {
    const response = err(ErrorCodes.RATE_LIMITED, "This assistant is sending too many requests", 429);
    response.headers.set("Retry-After", String(wait));
    return response;
  }

  const text = await readBody(request);
  if (text === null) return err(ErrorCodes.VALIDATION_ERROR, "The request is too large", 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return err(ErrorCodes.VALIDATION_ERROR, "The request isn't valid JSON", 400);
  }
  // Older versions of MCP allow several calls in one request, which would get around the limit above.
  if (Array.isArray(body)) return err(ErrorCodes.VALIDATION_ERROR, "Send one message per request", 400);

  const response = await serveMcp(request, session, body);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
