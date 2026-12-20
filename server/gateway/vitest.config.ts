import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    root: "src",
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      reportsDirectory: "../coverage",
      include: ["domain/**", "application/**", "infrastructure/**"],
      exclude: ["**/__tests__/**", "**/*.test.ts"],
    },
  },
});
