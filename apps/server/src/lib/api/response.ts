import { NextResponse } from "next/server";
import { ServiceError } from "./errors";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data, error: null }, { status });
}

export function err(code: string, message: string, status: number): NextResponse {
  return NextResponse.json({ data: null, error: { code, message } }, { status });
}

export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): NextResponse {
  return ok({ items, total, page, limit });
}

/** Answers with what `run` returns, or with the error envelope for a ServiceError. Anything else stays a 500. */
export async function respond<T>(run: () => Promise<T>, status = 200): Promise<NextResponse> {
  try {
    return ok(await run(), status);
  } catch (error) {
    if (error instanceof ServiceError) return err(error.code, error.message, error.status);
    throw error;
  }
}
