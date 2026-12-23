import { resolve } from "node:path";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";

let server: ViteDevServer;

beforeAll(async () => {
  server = await createServer({
    root: resolve(import.meta.dirname, ".."),
    configFile: false,
    logLevel: "silent",
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
  });
});
afterAll(() => server.close());

it("a changed scene file stops at scenes.ts, before the store that holds the open scene", async () => {
  const client = server.environments.client;
  await client.transformRequest("/src/scenes.ts");
  const scenes = await client.moduleGraph.getModuleByUrl("/src/scenes.ts");
  const files = [...(scenes?.importedModules ?? [])].map((m) => m.url).filter((url) => url.includes(".scene.json"));
  expect(files).toHaveLength(3);
  expect(scenes?.isSelfAccepting).toBe(true);
});
