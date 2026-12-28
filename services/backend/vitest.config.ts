import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Allow cold WASM PGlite PostgreSQL startup when many worker suites boot in parallel
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
