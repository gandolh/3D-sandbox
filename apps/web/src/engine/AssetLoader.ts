import {
  type AssetGeometry,
  type AssetSource,
  type ImpostorAsset,
  type MaterialMaps,
  type MaterialSource,
  prepareAsset,
} from "@solstice/geometry";
import type { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export interface LoadedAssets {
  assets: AssetSource;
  materialsFor(doc: SceneDocument): MaterialSource;
  sizes: ReadonlyMap<string, readonly [number, number, number]>;
}

export async function loadAssets(signal?: AbortSignal): Promise<LoadedAssets> {
  const entries = new Map<string, AssetGeometry>();
  const impostors = new Map<string, ImpostorAsset>();

  const stopped = (): boolean => signal?.aborted === true;

  let index: {
    models?: { id: string; path: string }[];
    impostors?: { id: string; atlas: string; meta: string }[];
    materials?: { id: string; maps: Record<string, string> }[];
  };
  try {
    const response = await fetch("/assets-src/index.json", signal === undefined ? {} : { signal });
    if (!response.ok) return bundle(entries, impostors, new Map());
    index = (await response.json()) as typeof index;
  } catch {
    return bundle(entries, impostors, new Map());
  }

  const loader = new GLTFLoader();
  await Promise.all(
    (index.models ?? []).map(async (model) => {
      if (stopped()) return;
      try {
        const gltf = await loader.loadAsync(`/assets-src/${model.path}`);
        if (stopped()) return;
        const prepared = prepareAsset(gltf.scene);
        if (prepared.triangles > 0) entries.set(model.id, prepared);
      } catch {
        // Left out, so the generator falls back to its proxy.
      }
    }),
  );

  const textures = new THREE.TextureLoader();
  await Promise.all(
    (index.impostors ?? []).map(async (entry) => {
      if (stopped()) return;
      try {
        const meta = (await (
          await fetch(`/assets-src/${entry.meta}`, signal === undefined ? {} : { signal })
        ).json()) as {
          angles: number;
          size: [number, number, number];
        };
        if (stopped()) return;
        const texture = await textures.loadAsync(`/assets-src/${entry.atlas}`);
        if (stopped()) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        impostors.set(entry.id, { texture, angles: meta.angles, size: meta.size });
      } catch {
        // Left out, so scatter falls back to the proxy cone.
      }
    }),
  );

  const libraryMaps = new Map<string, MaterialMaps>();
  await Promise.all(
    (index.materials ?? []).map(async (entry) => {
      if (stopped()) return;
      const maps: MaterialMaps = {};
      await Promise.all(
        textureGroups(entry.maps).map(async ({ path, colorSpace, roles }) => {
          if (stopped()) return;
          try {
            const texture = await textures.loadAsync(`/assets-src/${path}`);
            if (stopped()) {
              texture.dispose();
              return;
            }
            texture.colorSpace = colorSpace;
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            for (const role of roles) (maps as Record<string, THREE.Texture>)[role] = texture;
          } catch {
            // One missing map is not a missing material.
          }
        }),
      );
      if (Object.keys(maps).length > 0) libraryMaps.set(entry.id, maps);
    }),
  );

  return bundle(entries, impostors, libraryMaps);
}

export function textureGroups(
  maps: Readonly<Record<string, string>>,
): { path: string; colorSpace: THREE.ColorSpace; roles: string[] }[] {
  const groups = new Map<string, { path: string; colorSpace: THREE.ColorSpace; roles: string[] }>();
  for (const [role, path] of Object.entries(maps)) {
    const colorSpace = role === "map" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    const key = `${colorSpace}\u0000${path}`;
    const group = groups.get(key);
    if (group === undefined) groups.set(key, { path, colorSpace, roles: [role] });
    else group.roles.push(role);
  }
  return [...groups.values()];
}

function bundle(
  entries: ReadonlyMap<string, AssetGeometry>,
  impostors: ReadonlyMap<string, ImpostorAsset>,
  libraryMaps: ReadonlyMap<string, MaterialMaps>,
): LoadedAssets {
  const sizes = new Map<string, readonly [number, number, number]>();
  for (const [id, asset] of entries) sizes.set(id, asset.size);

  return {
    assets: {
      get: (id) => entries.get(id),
      impostor: (id) => impostors.get(id),
    },
    sizes,
    materialsFor: (doc) => {
      const byMaterialId = new Map<string, MaterialMaps>();
      for (const [id, definition] of Object.entries(doc.materials)) {
        if (definition.slug === undefined || definition.source === "procedural") continue;
        const found = libraryMaps.get(`${definition.source}/${definition.slug}`);
        if (found !== undefined) byMaterialId.set(id, found);
      }
      return { maps: (id) => byMaterialId.get(id) };
    },
  };
}

export function sizesFrom(assets: AssetSource, ids: readonly string[]) {
  const table = new Map<string, readonly [number, number, number]>();
  for (const id of ids) {
    const asset = assets.get(id);
    if (asset !== undefined) table.set(id, asset.size);
  }
  return { get: (id: string) => table.get(id) };
}
