import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, posix } from "node:path";
import type { SceneDocument } from "@solstice/schema";
import { type AssetIndex, assetIndex, assetsNamedBy, type IndexedEntry } from "./index-json.ts";
import type { ManifestEntry } from "./manifest.ts";

export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

export interface Shipment {
  entries: IndexedEntry[];
  files: { path: string; kind: "model" | "impostor" }[];
  textures: string[];
  maps: { from: string; to: string }[];
  missing: string[];
  tooHeavy: { id: string; bytes: number }[];
}

export function oneK(file: string): string {
  const renamed = file.replace(/([_-])2([kK])(?=[_.-][^/]*$)/, "$11$2");
  if (renamed !== file) return renamed;
  const ext = extname(file);
  return `${file.slice(0, file.length - ext.length)}_1k${ext}`;
}

const RESIZABLE = new Set([".jpg", ".jpeg", ".png"]);

async function modelFiles(root: string, entry: ManifestEntry): Promise<{ files: string[]; images: string[] } | null> {
  const gltf = entry.gltf;
  if (gltf === undefined) return null;
  if (gltf.endsWith(".glb")) return { files: [gltf], images: [] };
  let parsed: { buffers?: { uri?: string }[]; images?: { uri?: string }[] };
  try {
    parsed = JSON.parse(await readFile(join(root, entry.source, entry.slug, gltf), "utf8")) as typeof parsed;
  } catch {
    return null;
  }
  const paths = (parts: { uri?: string }[] = []): string[] => [
    ...new Set(
      parts
        .map((part) => part.uri)
        .filter((uri): uri is string => uri !== undefined && !uri.startsWith("data:"))
        .map((uri) => posix.normalize(posix.join(posix.dirname(gltf), decodeURIComponent(uri)))),
    ),
  ];
  const referenced = paths(parsed.images);
  const images = referenced.filter((file) => RESIZABLE.has(extname(file).toLowerCase()));
  const files = [gltf, ...new Set([...paths(parsed.buffers), ...referenced.filter((file) => !images.includes(file))])];
  return [...files, ...images].every((file) => entry.files.includes(file)) ? { files, images } : null;
}

async function bytesOf(root: string, paths: readonly string[]): Promise<number> {
  let total = 0;
  for (const path of paths) total += (await stat(join(root, path))).size;
  return total;
}

export async function planShipment(
  root: string,
  manifest: readonly ManifestEntry[],
  docs: readonly Pick<SceneDocument, "subject" | "context" | "materials">[],
  maxModelBytes = MAX_MODEL_BYTES,
): Promise<Shipment> {
  const byId = new Map(manifest.map((entry) => [entry.id, entry]));
  const wanted = { models: new Set<string>(), impostors: new Set<string>(), materials: new Set<string>() };
  for (const doc of docs) {
    const needs = assetsNamedBy(doc);
    for (const id of needs.models) wanted.models.add(id);
    for (const id of needs.impostors) wanted.impostors.add(id);
    for (const id of needs.materials) wanted.materials.add(id);
  }

  const shipped = new Map<string, IndexedEntry>();
  const ship = (entry: ManifestEntry): IndexedEntry => {
    const found = shipped.get(entry.id);
    if (found !== undefined) return found;
    const fresh: IndexedEntry = { id: entry.id, source: entry.source, slug: entry.slug };
    shipped.set(entry.id, fresh);
    return fresh;
  };
  const files: Shipment["files"] = [];
  const textures: string[] = [];
  const maps: Shipment["maps"] = [];
  const missing = new Set<string>();
  const tooHeavy: Shipment["tooHeavy"] = [];

  for (const id of [...wanted.models].sort()) {
    const entry = byId.get(id);
    const parts = entry === undefined ? null : await modelFiles(root, entry);
    if (entry === undefined || parts === null || entry.gltf === undefined) {
      missing.add(id);
      continue;
    }
    const inFolder = (part: string): string => `${entry.source}/${entry.slug}/${part}`;
    const bytes = await bytesOf(root, [...parts.files, ...parts.images].map(inFolder));
    if (bytes > maxModelBytes) {
      tooHeavy.push({ id, bytes });
      continue;
    }
    ship(entry).gltf = entry.gltf;
    for (const part of parts.files) files.push({ path: inFolder(part), kind: "model" });
    textures.push(...parts.images.map(inFolder));
  }

  for (const id of [...wanted.impostors].sort()) {
    const entry = byId.get(id);
    const impostor = entry?.impostor;
    if (entry === undefined || impostor === undefined) continue;
    ship(entry).impostor = impostor;
    for (const part of [impostor.atlas, impostor.meta]) {
      files.push({ path: `${entry.source}/${entry.slug}/${part}`, kind: "impostor" });
    }
  }

  for (const id of [...wanted.materials].sort()) {
    const entry = byId.get(id);
    if (entry?.maps === undefined) {
      missing.add(id);
      continue;
    }
    const renamed = Object.fromEntries(Object.entries(entry.maps).map(([role, file]) => [role, oneK(file)]));
    ship(entry).maps = renamed;
    for (const file of new Set(Object.values(entry.maps))) {
      maps.push({ from: `${entry.source}/${entry.slug}/${file}`, to: `${entry.source}/${entry.slug}/${oneK(file)}` });
    }
  }

  return {
    entries: [...shipped.values()].sort((a, b) => a.id.localeCompare(b.id)),
    files,
    textures,
    maps,
    missing: [...missing].sort(),
    tooHeavy,
  };
}

export interface Resizer {
  settings: string;
  run(input: string, output: string): Promise<void>;
}

export interface Shipped {
  index: AssetIndex;
  bytes: { models: number; impostors: number; maps: number; mapsAt2k: number; index: number; total: number };
  resized: number;
  reused: number;
  asIs: string[];
}

const exists = async (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    () => false,
  );

async function place(from: string, to: string): Promise<number> {
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
  return (await stat(to)).size;
}

export async function writeShipment(
  plan: Shipment,
  dirs: { from: string; to: string; cache: string },
  resizer: Resizer,
): Promise<Shipped> {
  const bytes = { models: 0, impostors: 0, maps: 0, mapsAt2k: 0, index: 0, total: 0 };
  await mkdir(dirs.to, { recursive: true });
  for (const file of plan.files) {
    const size = await place(join(dirs.from, file.path), join(dirs.to, file.path));
    if (file.kind === "model") bytes.models += size;
    else bytes.impostors += size;
  }

  await mkdir(dirs.cache, { recursive: true });
  let resized = 0;
  let reused = 0;
  const asIs = new Map<string, string>();
  const shrink = async (from: string, to: string): Promise<number> => {
    const source = join(dirs.from, from);
    const info = await stat(source);
    const key = createHash("sha256")
      .update([resizer.settings, from, info.size, info.mtimeMs].join("\u0000"))
      .digest("hex")
      .slice(0, 32);
    const cached = join(dirs.cache, `${key}${extname(to)}`);
    if (await exists(cached)) reused++;
    else {
      const part = join(dirs.cache, `${key}.part${extname(to)}`);
      try {
        await resizer.run(source, part);
        await rename(part, cached);
        resized++;
      } catch {
        await rm(part, { force: true });
        asIs.set(to, from);
        return place(source, join(dirs.to, from));
      }
    }
    return place(cached, join(dirs.to, to));
  };

  for (const texture of plan.textures) bytes.models += await shrink(texture, texture);
  for (const map of plan.maps) {
    bytes.mapsAt2k += (await stat(join(dirs.from, map.from))).size;
    bytes.maps += await shrink(map.from, map.to);
  }

  const index = assetIndex(plan.entries);
  for (const material of index.materials) {
    for (const [role, path] of Object.entries(material.maps)) material.maps[role] = asIs.get(path) ?? path;
  }
  const json = JSON.stringify(index);
  await writeFile(join(dirs.to, "index.json"), json);
  bytes.index = Buffer.byteLength(json);
  bytes.total = bytes.models + bytes.impostors + bytes.maps + bytes.index;
  return { index, bytes, resized, reused, asIs: [...asIs.values()] };
}
