import preset from "./vendor/house-style/knip.json" with { type: "json" };

export default {
  ...preset,
  workspaces: {
    ".": {
      entry: ["assets/bake/serve.ts", "assets/bake/impostor.js"],
      ignoreDependencies: ["happy-dom", "three"],
    },
    "apps/api": { entry: ["src/server.ts"] },
    scenes: { entry: ["src/*.ts"] },
  },
};
