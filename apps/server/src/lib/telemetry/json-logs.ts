import { format, stripVTControlCharacters } from "node:util";
import { isSpanContextValid, trace } from "@opentelemetry/api";

const LEVELS = { debug: "debug", log: "info", info: "info", warn: "warn", error: "error" } as const;
type ConsoleMethod = keyof typeof LEVELS;

/**
 * One log call as a single line of JSON, with the ids of the trace it happened in. The field names are the
 * ones log backends read without setup (Datadog: level, message, service, trace_id, span_id, error.*).
 */
export function formatLogLine(method: ConsoleMethod, args: unknown[], service: string): string {
  const base = { timestamp: new Date().toISOString(), level: LEVELS[method] };
  try {
    const span = trace.getActiveSpan()?.spanContext();
    // The first error's stack goes in its own field, so the message stays readable. Any other error is
    // written out in full in the message, as console does.
    const errorIndex = args.findIndex((arg) => arg instanceof Error);
    const error = args[errorIndex] as Error | undefined;
    const parts = args.map((arg, index) => (index === errorIndex ? String(error?.message) : arg));
    // Only text the caller put first is a format string. An error's message may contain a % of its own.
    const message = errorIndex === 0 ? format("%s", ...parts) : format(...parts);

    return JSON.stringify({
      ...base,
      message: stripVTControlCharacters(message).trim(),
      service,
      ...(span && isSpanContextValid(span) && { trace_id: span.traceId, span_id: span.spanId }),
      ...(error && {
        error: {
          kind: String(error.name),
          message: String(error.message),
          // %O also writes out a cause and codes such as SQLITE_BUSY
          stack: stripVTControlCharacters(format("%O", error)),
        },
      }),
    });
  } catch {
    // Most log calls sit in a catch block, so a value that can't be read must not throw there.
    const text = args.filter((arg) => typeof arg === "string").join(" ");
    return JSON.stringify({ ...base, message: text || "(a log message that couldn't be written)", service });
  }
}

/**
 * Turns everything written through console into JSON lines. Done here rather than with a logger at each call,
 * so Next.js's own messages (such as an error a page threw) get their trace ids too.
 */
export function installJsonLogs(service: string): void {
  for (const method of Object.keys(LEVELS) as ConsoleMethod[]) {
    const stream = method === "warn" || method === "error" ? process.stderr : process.stdout;
    console[method] = (...args: unknown[]) => {
      stream.write(`${formatLogLine(method, args, service)}\n`);
    };
  }
}
