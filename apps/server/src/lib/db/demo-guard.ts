import { basename } from "node:path";

// The only databases the demo and e2e scripts may delete or seed. Anything else (above all a real
// household database such as /data/home-cms.db) is refused, whatever DATABASE_PATH says.
const THROWAWAY_DATABASES = new Set(["demo.db", "e2e.db"]);

export function assertThrowawayDatabase(path: string): void {
  if (!THROWAWAY_DATABASES.has(basename(path))) {
    console.error(
      `Refusing to touch ${path}: demo and e2e scripts only work on ${[...THROWAWAY_DATABASES].join(" or ")}.`,
    );
    process.exit(1);
  }
}
