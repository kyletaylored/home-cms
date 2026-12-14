import { ok } from "@/lib/api/response";
import { APP_VERSION } from "@/lib/version";

export async function GET() {
  return ok({ status: "ok", version: APP_VERSION });
}
