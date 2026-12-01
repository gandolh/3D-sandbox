import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts", "assets/test/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "web",
          environment: "happy-dom",
          include: ["apps/web/test/**/*.test.tsx"],
          setupFiles: ["apps/web/test/setup.ts"],
        },
      },
    ],
  },
});
