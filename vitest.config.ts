import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          testTimeout: 30_000,
          hookTimeout: 30_000,
          environment: "node",
          include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts", "assets/test/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "web",
          testTimeout: 30_000,
          hookTimeout: 30_000,
          environment: "happy-dom",
          include: ["apps/web/test/**/*.test.tsx"],
          setupFiles: ["apps/web/test/setup.ts"],
        },
      },
    ],
  },
});
