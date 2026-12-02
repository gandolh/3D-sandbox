import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { SceneDocument } from "@solstice/schema";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Logger, type Plugin } from "vite";
import { assetIndex } from "../../assets/index-json.ts";
import { readManifest } from "../../assets/manifest.ts";
import { MAX_MODEL_BYTES, planShipment, type Resizer, writeShipment } from "../../assets/ship.ts";

const repo = resolve(import.meta.dirname, "..", "..");
const root = join(repo, "assets-src");

function assetsSrc(): Plugin {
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
      server.middlewares.use(`${server.config.base}assets-src`, (req, res, next) => {
        if ((req.url ?? "").startsWith("/index.json")) {
          void readManifest(root).then((entries) => {
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify(assetIndex(entries)));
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

async function oneKMaps(): Promise<Resizer> {
  const { default: sharp } = await import("sharp");
  return {
    settings: "inside 1024, jpeg q90 4:4:4 mozjpeg, png level 9",
    async run(input, output) {
      const image = sharp(input).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true });
      const encoded =
        extname(input).toLowerCase() === ".png"
          ? image.png({ compressionLevel: 9 })
          : image.jpeg({ quality: 90, chromaSubsampling: "4:4:4", mozjpeg: true });
      await encoded.toFile(output);
    },
  };
}

const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function shipAssetsSrc(): Plugin {
  let outDir = "";
  let logger: Logger | undefined;

  return {
    name: "solstice-ship-assets-src",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      logger = config.logger;
    },
    async writeBundle() {
      const scenes = [...this.getModuleIds()].filter((id) => id.endsWith(".scene.json")).sort();
      const docs = await Promise.all(
        scenes.map(async (file) => SceneDocument.parse(JSON.parse(await readFile(file, "utf8")))),
      );
      const plan = await planShipment(root, await readManifest(root), docs);
      const shipped = await writeShipment(
        plan,
        { from: root, to: join(outDir, "assets-src"), cache: join(repo, "node_modules", ".cache", "solstice-1k") },
        await oneKMaps(),
      );
      const { bytes } = shipped;
      logger?.info(
        `assets-src: shipped ${mb(bytes.total)} for ${scenes.length} scenes (models ${mb(bytes.models)}, ` +
          `impostors ${mb(bytes.impostors)}, maps ${mb(bytes.maps)} at 1k from ${mb(bytes.mapsAt2k)} at 2k); ` +
          `${shipped.resized} maps resized, ${shipped.reused} from the cache`,
      );
      const left = [
        ...plan.missing.map((id) => `${id} (not downloaded)`),
        ...plan.tooHeavy.map(({ id, bytes: size }) => `${id} (model ${mb(size)}, over ${mb(MAX_MODEL_BYTES)})`),
      ];
      if (left.length > 0) {
        logger?.warn(`assets-src: left out, so the site draws a proxy or a flat colour for it: ${left.join(", ")}`);
      }
      if (shipped.asIs.length > 0) {
        logger?.warn(`assets-src: shipped at full size, the resize could not read it: ${shipped.asIs.join(", ")}`);
      }
    },
  };
}

export default defineConfig({
  base: process.env.SOLSTICE_BASE ?? "/",
  define: {
    __API_BASE__: JSON.stringify(process.env.SOLSTICE_API_BASE ?? "/api"),
  },
  plugins: [react(), tailwindcss(), assetsSrc(), shipAssetsSrc()],
  server: {
    port: 5173,
    proxy: { "/api": { target: "http://localhost:5174", changeOrigin: true } },
  },
  build: {
    target: "es2023",
    sourcemap: false,
  },
});
