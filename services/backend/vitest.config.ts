import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Cap parallel workers so PGlite WASM instances don't saturate CPU on cold boot
    poolOptions: {
      forks: { minForks: 1, maxForks: 4 },
      threads: { minThreads: 1, maxThreads: 4 },
    },
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
