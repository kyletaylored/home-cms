import { accessSync, constants, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const HELP_URL = "https://kyletaylored.github.io/home-cms/self-hosting/docker-compose/#data-folder-errors";

/** Explains, in one message, which path can't be written and which user needs access to it. */
export function dataFolderErrorMessage(folder: string, path: string, reason: string, uid?: number, gid?: number) {
  const what = path === folder ? `its data folder ${folder}` : `${path} in its data folder ${folder}`;
  const lines = [`Home CMS can't start: it can't create or write ${what} (${reason}).`];
  if (reason !== "EACCES" && reason !== "EPERM") {
    // A full disk, a read-only mount, a file in the way: changing the owner wouldn't help.
    lines.push("Check that the folder's disk isn't full or read-only, and that DATABASE_PATH is right.");
  } else if (uid === undefined || gid === undefined) {
    lines.push("Give the user that runs Home CMS write access to that folder.");
  } else {
    lines.push(
      `It is running as user id ${uid}, group id ${gid}, and that user must own the folder.`,
      `In Docker or on a NAS, run this as root on the host, with the folder that is mounted at ${folder}:`,
      `  chown -R ${uid}:${gid} <host folder>`
    );
  }
  lines.push(`Help: ${HELP_URL}`);
  return lines.join("\n");
}

function reasonFrom(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code ?? (error instanceof Error ? error.message : String(error));
}

/**
 * Creates the folder that holds the database and uploads if needed, and checks this process can write to it.
 * Returns the message to show when it can't, or null when all is well. Must not import `./client`, which opens
 * the database (and throws a bare EACCES) as soon as it is evaluated.
 */
export function checkDataFolder(databasePath = process.env.DATABASE_PATH ?? "./data/home-cms.db"): string | null {
  const database = resolve(databasePath);
  const folder = dirname(database);
  const fail = (path: string, error: unknown) =>
    dataFolderErrorMessage(folder, path, reasonFrom(error), process.getuid?.(), process.getgid?.());

  try {
    mkdirSync(folder, { recursive: true });
    // A real write, because permission bits alone don't account for read-only mounts or ACLs.
    const probe = join(folder, `.home-cms-write-check-${process.pid}`);
    writeFileSync(probe, "");
    rmSync(probe, { force: true });
  } catch (error) {
    return fail(folder, error);
  }

  // The folder can be right while its contents still belong to another user (a `chown` without -R).
  const uploads = join(folder, "uploads");
  const contents = [database, `${database}-wal`, `${database}-shm`, uploads, join(uploads, "recipes"), join(uploads, "avatars")];
  for (const path of contents) {
    if (!existsSync(path)) continue;
    try {
      accessSync(path, constants.R_OK | constants.W_OK);
    } catch (error) {
      return fail(path, error);
    }
  }
  return null;
}

/**
 * Stops the server when the data folder is unusable. Without this, Next.js keeps running after the failed
 * startup hook and answers every request, the health check included, with a 500.
 */
export function exitIfDataFolderUnusable() {
  const message = checkDataFolder();
  if (!message) return;
  console.error(message);
  process.exit(1);
}
