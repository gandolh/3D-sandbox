import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { readManifest } from "../../assets/manifest.ts";

function assetsSrc(): Plugin {
  const root = resolve(import.meta.dirname, "..", "..", "assets-src");
  const types: Record<string, string> = {
    ".gltf": "model/gltf+json",
    ".glb": "model/gltf-binary",
    ".bin": "application/octet-stream",
    ".jpg": "image/jpeg",
    ".png": "image/png",
  };

  return {
    name: "solstice-assets-src",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/assets-src", (req, res, next) => {
        if ((req.url ?? "").startsWith("/index.json")) {
          void readManifest(root).then((entries) => {
            res.setHeader("content-type", "application/json");
            res.end(
              JSON.stringify({
                models: entries
                  .filter((e) => e.gltf !== undefined)
                  .map((e) => ({ id: e.id, path: `${e.source}/${e.slug}/${e.gltf}` })),
                materials: entries.flatMap(({ id, source, slug, maps }) =>
                  maps === undefined
                    ? []
                    : [
                        {
                          id,
                          maps: Object.fromEntries(
                            Object.entries(maps).map(([role, file]) => [role, `${source}/${slug}/${file}`]),
                          ),
                        },
                      ],
                ),
                impostors: entries.flatMap(({ id, source, slug, impostor }) =>
                  impostor === undefined
                    ? []
                    : [
                        {
                          id,
                          atlas: `${source}/${slug}/${impostor.atlas}`,
                          meta: `${source}/${slug}/${impostor.meta}`,
                        },
                      ],
                ),
              }),
            );
          });
          return;
        }
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
        const file = join(root, rel);
        if (!file.startsWith(root)) {
          res.statusCode = 403;
          res.end();
          return;
        }
        stat(file)
          .then((info) => {
            if (!info.isFile()) return next();
            res.setHeader("content-type", types[extname(file).toLowerCase()] ?? "application/octet-stream");
            createReadStream(file).pipe(res);
          })
          .catch(() => next());
      });
    },
  };
}

export default defineConfig({
  base: process.env.SOLSTICE_BASE ?? "/",
  define: {
    __API_BASE__: JSON.stringify(process.env.SOLSTICE_API_BASE ?? "/api"),
  },
  plugins: [react(), tailwindcss(), assetsSrc()],
  server: {
    port: 5173,
    proxy: { "/api": { target: "http://localhost:5174", changeOrigin: true } },
  },
  build: {
    target: "es2023",
    sourcemap: false,
  },
});
