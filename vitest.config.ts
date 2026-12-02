import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The default worker pool crashes on Node 24 + Windows ("Cannot read properties of
    // undefined (reading 'config')"); vmThreads runs the same tests reliably.
    pool: "vmThreads",
    include: ["lib/**/*.test.ts"],
  },
});
