import { chmod, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SceneDocument } from "@solstice/schema";
import { type Download, downloadScript, heavyScript } from "./download-script.ts";

const here = dirname(fileURLToPath(import.meta.url));
const scenesDir = join(here, "..", "scenes");
const outDir = join(here, "..", "assets-src");

const RES = "2k";

interface Wanted {
  source: string;
  slug: string;
  kind: "model" | "material";
  usedBy: Set<string>;
}

const wanted = new Map<string, Wanted>();
const want = (source: string, slug: string, kind: Wanted["kind"], scene: string): void => {
  const key = `${source}/${slug}`;
  const existing = wanted.get(key);
  if (existing !== undefined) {
    existing.usedBy.add(scene);
    return;
  }
  wanted.set(key, { source, slug, kind, usedBy: new Set([scene]) });
};

for (const file of (await readdir(scenesDir)).filter((f) => f.endsWith(".scene.json"))) {
  const doc = SceneDocument.parse(JSON.parse(await readFile(join(scenesDir, file), "utf8")));

  for (const placement of doc.subject.placements) {
    const [source, slug] = placement.asset.split("/");
    if (source !== undefined && slug !== undefined) want(source, slug, "model", doc.id);
  }
  for (const field of doc.context.scatter) {
    for (const asset of field.assets) {
      const [source, slug] = asset.split("/");
      if (source !== undefined && slug !== undefined) want(source, slug, "model", doc.id);
    }
  }
  for (const material of Object.values(doc.materials)) {
    if (material.source === "procedural" || material.slug === undefined) continue;
    want(material.source, material.slug, "material", doc.id);
  }
}

const HEAVY_BYTES = 50 * 1024 * 1024;

const totalBytes = (d: Download[]): number => d.reduce((n, f) => n + f.bytes, 0);

interface Resolved extends Wanted {
  ok: boolean;
  downloads: Download[];
  note?: string;
}

const PH_MAPS = ["Diffuse", "nor_gl", "arm", "Displacement"];

async function resolvePolyHaven(w: Wanted): Promise<Resolved> {
  const response = await fetch(`https://api.polyhaven.com/files/${w.slug}`);
  if (!response.ok) {
    return { ...w, ok: false, downloads: [], note: `not found (HTTP ${response.status})` };
  }
  const files = (await response.json()) as Record<string, unknown>;
  const downloads: Download[] = [];

  if (w.kind === "model") {
    const gltf = (
      files.gltf as
        | Record<
            string,
            {
              gltf?: {
                url?: string;
                size?: number;
                include?: Record<string, { url?: string; size?: number }>;
              };
            }
          >
        | undefined
    )?.[RES]?.gltf;
    if (gltf?.url === undefined) return { ...w, ok: false, downloads: [], note: `no ${RES} glTF` };
    downloads.push({ url: gltf.url, target: `${w.slug}_${RES}.gltf`, bytes: gltf.size ?? 0 });
    for (const [rel, file] of Object.entries(gltf.include ?? {})) {
      if (file.url !== undefined) {
        downloads.push({ url: file.url, target: rel, bytes: file.size ?? 0 });
      }
    }
  } else {
    for (const map of PH_MAPS) {
      const entry = (files[map] as Record<string, Record<string, { url?: string; size?: number }>> | undefined)?.[RES]
        ?.jpg;
      if (entry?.url !== undefined) {
        downloads.push({
          url: entry.url,
          target: entry.url.split("/").pop() ?? `${map}.jpg`,
          bytes: entry.size ?? 0,
        });
      }
    }
    if (downloads.length === 0) return { ...w, ok: false, downloads: [], note: `no ${RES} maps` };
  }
  return { ...w, ok: true, downloads };
}

async function resolveAmbientCg(w: Wanted): Promise<Resolved> {
  const response = await fetch(`https://ambientcg.com/api/v2/full_json?id=${w.slug}&include=downloadData`);
  if (!response.ok) {
    return { ...w, ok: false, downloads: [], note: `not found (HTTP ${response.status})` };
  }
  const body = (await response.json()) as {
    foundAssets?: {
      downloadFolders?: Record<
        string,
        {
          downloadFiletypeCategories?: Record<
            string,
            { downloads?: { attribute?: string; downloadLink?: string; size?: number }[] }
          >;
        }
      >;
    }[];
  };
  const zips = body.foundAssets?.[0]?.downloadFolders?.default?.downloadFiletypeCategories?.zip?.downloads ?? [];
  const pick = zips.find((z) => z.attribute === `${RES.toUpperCase()}-JPG`);
  if (pick?.downloadLink === undefined) {
    return { ...w, ok: false, downloads: [], note: `no ${RES.toUpperCase()}-JPG zip` };
  }
  return {
    ...w,
    ok: true,
    downloads: [
      {
        url: pick.downloadLink,
        target: `${w.slug}_${RES.toUpperCase()}-JPG.zip`,
        bytes: pick.size ?? 0,
      },
    ],
  };
}

const resolved: Resolved[] = [];
for (const w of [...wanted.values()].sort((a, b) => `${a.source}/${a.slug}`.localeCompare(`${b.source}/${b.slug}`))) {
  if (w.source === "polyhaven") resolved.push(await resolvePolyHaven(w));
  else if (w.source === "ambientcg") resolved.push(await resolveAmbientCg(w));
  else resolved.push({ ...w, ok: false, downloads: [], note: `unknown source "${w.source}"` });
}

await mkdir(outDir, { recursive: true });

const missing = resolved.filter((r) => !r.ok);
const heavy = resolved.filter((r) => r.ok && totalBytes(r.downloads) > HEAVY_BYTES);
const fetchable = resolved.filter((r) => r.ok && totalBytes(r.downloads) <= HEAVY_BYTES);
const bytes = (n: number): string => (n === 0 ? "**size unknown**" : `${(n / 1024 / 1024).toFixed(1)} MB`);

const rows = resolved
  .map((r) => {
    const size = r.ok ? bytes(totalBytes(r.downloads)) : "";
    const state = r.ok
      ? totalBytes(r.downloads) > HEAVY_BYTES
        ? `**too heavy** — ${size}`
        : `${r.downloads.length} file(s), ${size}`
      : `**${r.note}**`;
    return `| \`${r.source}/${r.slug}\` | ${r.kind} | ${state} | ${[...r.usedBy].join(", ")} |`;
  })
  .join("\n");

await writeFile(
  join(outDir, "DOWNLOADS.md"),
  `# Assets to download

Generated by \`node assets/download-list.ts\` from the scenes themselves — do not
edit by hand, and do not treat it as a record of what is *present*. What is
present is whatever \`assets-src/\` contains; \`assets/manifest.ts\` reads that,
and \`npm run check\` fails when a scene names something missing.

All sources here are **CC0**. Resolution is ${RES}; 4k is gitignored.

Run \`bash assets-src/download.sh\` to fetch everything into place.

| Asset | Kind | Files | Used by |
|---|---|---|---|
${rows}

${missing.length === 0 ? "Every referenced asset resolved." : `## Unresolved\n\n${missing.map((m) => `- \`${m.source}/${m.slug}\` — ${m.note}`).join("\n")}\n\nThese must be fixed in the scene, not worked around here.`}

## Too heavy to fetch by default

${
  heavy.length === 0
    ? "None."
    : `Poly Haven's photoreal vegetation carries far more mesh than the two-tier
decision anticipated — the wiki's "50–200k triangles for a photoreal tree" is out
by about two orders of magnitude.

${heavy.map((h) => `- \`${h.source}/${h.slug}\` — **${bytes(totalBytes(h.downloads))}**, of which ${bytes(totalBytes(h.downloads.filter((d) => d.target.endsWith(".bin"))))} is mesh`).join("\n")}

Instancing does not help: a 905 MB mesh is 905 MB whether it appears once or 284
times, and a BVH has to be built over it either way. These want decimating to a
scatter LOD first. \`download.sh\` skips them; \`download-heavy.sh\` fetches them
if you want the originals to decimate from.`
}

Fetched by \`download.sh\`: **${bytes(fetchable.reduce((n, r) => n + totalBytes(r.downloads), 0))}** across ${fetchable.length} assets.
`,
);

await writeFile(
  join(outDir, "download.sh"),
  downloadScript(fetchable, missing, heavy, (a) => bytes(totalBytes(a.downloads))),
);
await chmod(join(outDir, "download.sh"), 0o755);
await writeFile(
  join(outDir, "download-heavy.sh"),
  heavyScript(heavy, (a) => bytes(totalBytes(a.downloads))),
);
await chmod(join(outDir, "download-heavy.sh"), 0o755);

await writeFile(
  join(here, "verified.json"),
  `${JSON.stringify(
    {
      note: "Generated by `node assets/download-list.ts`. Slugs confirmed to exist at source.",
      generated: new Date().toISOString().slice(0, 10),
      assets: resolved.filter((r) => r.ok && r.kind === "model").map((r) => `${r.source}/${r.slug}`),
      materials: resolved.filter((r) => r.ok && r.kind === "material").map((r) => `${r.source}/${r.slug}`),
    },
    null,
    2,
  )}\n`,
);

const SUSPICIOUS_BELOW = 512;
const suspect: string[] = [];
for (const r of resolved) {
  for (const d of r.downloads) {
    const path = join(outDir, `${r.source}/${r.slug}`, d.target);
    let size: number;
    try {
      size = (await stat(path)).size;
    } catch {
      continue;
    }
    if (d.bytes > 0 && size !== d.bytes) {
      suspect.push(`${r.source}/${r.slug}/${d.target} — ${size} bytes on disk, source says ${d.bytes}`);
    } else if (size < SUSPICIOUS_BELOW) {
      suspect.push(`${r.source}/${r.slug}/${d.target} — only ${size} bytes`);
    }
  }
}

const totalFiles = resolved.reduce((n, r) => n + r.downloads.length, 0);
console.log(`${resolved.length} assets referenced · ${totalFiles} files to fetch · ${missing.length} unresolved`);
for (const m of missing) console.error(`  ✗ ${m.source}/${m.slug} — ${m.note}`);
for (const line of suspect) console.error(`  ! ${line} — delete it and re-run download.sh`);
if (suspect.length > 0) {
  console.error(
    `  ${suspect.length} file(s) on disk look wrong. A file that exists is never re-fetched, and nothing downstream checks it is valid.`,
  );
}
if (missing.length > 0) process.exitCode = 1;
void bytes;
