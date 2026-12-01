import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { dirname, extname, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { insideRoot } from "./paths.ts";
import { BakeTargetError, writeImpostor } from "./write.ts";

const here = dirname(fileURLToPath(import.meta.url));
const assetsRoot = resolve(here, "..", "..", "assets-src");
const insideAssets = (path: string): boolean => insideRoot(assetsRoot, path);

const TYPES: Record<string, string> = {
  ".gltf": "model/gltf+json",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

const server = await createServer({
  root: here,
  configFile: false,
  logLevel: "warn",
  server: { host: "127.0.0.1", port: 5199, strictPort: true },
  plugins: [
    {
      name: "bake-endpoints",
      configureServer(vite) {
        vite.middlewares.use("/assets-src", (req, res, next) => {
          const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
          const file = resolve(assetsRoot, `.${rel.startsWith("/") ? rel : `/${rel}`}`);
          if (!insideAssets(file)) {
            res.statusCode = 403;
            res.end();
            return;
          }
          stat(file)
            .then((info) => {
              if (!info.isFile()) return next();
              res.setHeader("content-type", TYPES[extname(file).toLowerCase()] ?? "application/octet-stream");
              createReadStream(file).pipe(res);
            })
            .catch(() => next());
        });

        vite.middlewares.use("/bake", (req, res) => {
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.end();
            return;
          }
          const chunks: Buffer[] = [];
          req.on("data", (c: Buffer) => chunks.push(c));
          req.on("end", () => {
            void (async () => {
              try {
                const body = new Response(Buffer.concat(chunks), {
                  headers: { "content-type": req.headers["content-type"] ?? "" },
                });
                const form = await body.formData();
                const asset = String(form.get("asset"));
                const meta = String(form.get("meta"));
                const atlas = form.get("atlas") as File;

                const outDir = await writeImpostor(assetsRoot, asset, Buffer.from(await atlas.arrayBuffer()), meta);

                console.log(`✓ ${asset} → ${outDir}`);
                res.statusCode = 200;
                res.end("ok");
              } catch (error) {
                if (error instanceof BakeTargetError) {
                  res.statusCode = 400;
                  res.end(error.message);
                  return;
                }
                console.error("✗ bake upload failed", error);
                res.statusCode = 500;
                res.end("failed");
              }
            })();
          });
        });
      },
    },
  ],
});

await server.listen();
console.log("bake server on http://localhost:5199/impostor.html");
