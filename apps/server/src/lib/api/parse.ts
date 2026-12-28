import type { z } from "zod";
import { invalidError } from "./errors";

/** Checks input against a shared schema, or throws the same 400 the routes have always answered with. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown, message?: string): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw invalidError(message ?? parsed.error.message);
  return parsed.data;
}
