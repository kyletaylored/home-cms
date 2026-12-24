import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkDataFolder, dataFolderErrorMessage, exitIfDataFolderUnusable } from "./data-folder";

// Folder permission bits don't stop writes on Windows or for root.
const permissionsApply = process.platform !== "win32" && process.getuid?.() !== 0;

let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "home-cms-data-folder-"));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  chmodSync(root, 0o755);
  rmSync(root, { recursive: true, force: true });
});

describe("dataFolderErrorMessage", () => {
  it("names the folder, the reason, the user id and the command that fixes it", () => {
    const message = dataFolderErrorMessage("/app/data", "/app/data", "EACCES", 568, 568);
    expect(message).toContain("can't create or write its data folder /app/data (EACCES)");
    expect(message).toContain("user id 568, group id 568");
    expect(message).toContain("chown -R 568:568 <host folder>");
  });

  it("leaves out ids where the platform has none", () => {
    expect(dataFolderErrorMessage("C:\\data", "C:\\data", "EPERM")).not.toContain("undefined");
  });

  it("doesn't blame the owner when the disk is full or read-only", () => {
    for (const reason of ["ENOSPC", "EROFS"]) {
      const message = dataFolderErrorMessage("/app/data", "/app/data", reason, 568, 568);
      expect(message).toContain(`its data folder /app/data (${reason})`);
      expect(message).toContain("full or read-only");
      expect(message).not.toContain("chown");
    }
  });
});

describe("checkDataFolder", () => {
  it("creates a missing folder and leaves nothing behind", () => {
    const folder = path.join(root, "nested", "data");
    expect(checkDataFolder(path.join(folder, "home-cms.db"))).toBeNull();
    expect(readdirSync(folder)).toEqual([]);
  });

  it("reports a folder that can't be created", () => {
    const blocker = path.join(root, "blocker");
    writeFileSync(blocker, "a file where the folder should go");
    const folder = path.join(blocker, "data");
    expect(checkDataFolder(path.join(folder, "home-cms.db"))).toContain(`its data folder ${folder} (`);
  });

  it.skipIf(!permissionsApply)("reports a folder this user can't write to, with the user's id", () => {
    chmodSync(root, 0o555);
    const message = checkDataFolder(path.join(root, "home-cms.db"));
    expect(message).toContain(`its data folder ${root} (EACCES)`);
    expect(message).toContain(`user id ${process.getuid?.()}`);
  });

  it.skipIf(process.getuid?.() === 0)("reports a database file this user can't write to inside a folder it can", () => {
    const database = path.join(root, "home-cms.db");
    writeFileSync(database, "");
    chmodSync(database, 0o444);
    const message = checkDataFolder(database);
    chmodSync(database, 0o644);
    expect(message).toContain(database);
  });

  it("accepts a folder that already holds data", () => {
    writeFileSync(path.join(root, "home-cms.db"), "");
    mkdirSync(path.join(root, "uploads", "recipes"), { recursive: true });
    expect(checkDataFolder(path.join(root, "home-cms.db"))).toBeNull();
  });
});

describe("exitIfDataFolderUnusable", () => {
  it("logs one message and exits with an error", () => {
    const blocker = path.join(root, "blocker");
    writeFileSync(blocker, "");
    vi.stubEnv("DATABASE_PATH", path.join(blocker, "data", "home-cms.db"));
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    exitIfDataFolderUnusable();
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0][0]).toContain("Home CMS can't start");
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("does nothing when the folder is fine", () => {
    vi.stubEnv("DATABASE_PATH", path.join(root, "home-cms.db"));
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    exitIfDataFolderUnusable();
    expect(exit).not.toHaveBeenCalled();
  });
});
