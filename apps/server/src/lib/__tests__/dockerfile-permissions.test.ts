import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const DOCKERFILE_PATH = path.resolve(__dirname, "../../../../../docker/Dockerfile");

describe("docker/Dockerfile .next/cache permissions", () => {
  it("creates /app/apps/server/.next/cache with sticky world-writable mode (1777) in the runner stage", () => {
    const content = readFileSync(DOCKERFILE_PATH, "utf8");
    const runnerStage = content.split(/^FROM\s+.*AS\s+runner\s*$/m)[1];
    expect(runnerStage, "expected a runner stage in docker/Dockerfile").toBeDefined();

    const cacheDirIndex = runnerStage.search(/mkdir\s+-p\s+\/app\/apps\/server\/\.next\/cache/);
    const chmodIndex = runnerStage.search(/chmod\s+1777\s+\/app\/apps\/server\/\.next\/cache/);
    const standaloneCopyIndex = runnerStage.search(/COPY\s+--from=builder\s+\/app\/apps\/server\/\.next\/standalone/);
    const userIndex = runnerStage.search(/^USER\s+nextjs\s*$/m);

    expect(standaloneCopyIndex, "expected standalone COPY before cache dir setup").toBeGreaterThanOrEqual(0);
    expect(cacheDirIndex, "expected mkdir -p /app/apps/server/.next/cache in runner stage").toBeGreaterThan(
      standaloneCopyIndex
    );
    expect(chmodIndex, "expected chmod 1777 /app/apps/server/.next/cache in runner stage").toBeGreaterThan(
      cacheDirIndex
    );
    expect(userIndex, "expected cache dir setup to run before switching to USER nextjs").toBeGreaterThan(chmodIndex);
  });

  it("does not restrict /app/apps/server/.next/cache ownership to only nextjs:nodejs", () => {
    const content = readFileSync(DOCKERFILE_PATH, "utf8");
    const runnerStage = content.split(/^FROM\s+.*AS\s+runner\s*$/m)[1];
    expect(runnerStage, "expected a runner stage in docker/Dockerfile").toBeDefined();

    expect(runnerStage).not.toMatch(/chown\s+.*nextjs:nodejs\s+\/app\/apps\/server\/\.next\/cache/);
  });
});
