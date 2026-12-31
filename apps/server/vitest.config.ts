import { defineConfig, configDefaults } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    testTimeout: 20000,
    fileParallelism: false,
    // Next's `output: "standalone"` build copies the whole traced source
    // tree — including *.test.ts files — into .next/standalone/. Without
    // this, a local .next/ build artifact makes every test run twice.
    exclude: [...configDefaults.exclude, "**/.next/**", "e2e/**", "e2e-design/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
