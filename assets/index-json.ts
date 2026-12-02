import type { SceneDocument } from "@solstice/schema";
import type { ManifestEntry } from "./manifest.ts";

export interface AssetIndex {
  models: { id: string; path: string }[];
  materials: { id: string; maps: Record<string, string> }[];
  impostors: { id: string; atlas: string; meta: string }[];
}

export type IndexedEntry = Pick<ManifestEntry, "id" | "source" | "slug" | "gltf" | "impostor" | "maps">;

export function assetIndex(entries: readonly IndexedEntry[]): AssetIndex {
  return {
    models: entries
      .filter((e) => e.gltf !== undefined)
      .map((e) => ({ id: e.id, path: `${e.source}/${e.slug}/${e.gltf}` })),
    materials: entries.flatMap(({ id, source, slug, maps }) =>
      maps === undefined
        ? []
        : [
            {
              id,
              maps: Object.fromEntries(Object.entries(maps).map(([role, file]) => [role, `${source}/${slug}/${file}`])),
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
  };
}

export interface AssetNeeds {
  models: string[];
  impostors: string[];
  materials: string[];
}

const distinct = (ids: Iterable<string>): string[] => [...new Set(ids)].sort();

export function assetsNamedBy(doc: Pick<SceneDocument, "subject" | "context" | "materials">): AssetNeeds {
  return {
    models: distinct(doc.subject.placements.map((p) => p.asset)),
    impostors: distinct(doc.context.scatter.flatMap((f) => f.assets)),
    materials: distinct(
      Object.values(doc.materials).flatMap((m) =>
        m.source === "procedural" || m.slug === undefined ? [] : [`${m.source}/${m.slug}`],
      ),
    ),
  };
}
