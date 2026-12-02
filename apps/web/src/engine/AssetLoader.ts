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
import type { AssetIndex, AssetNeeds } from "../../../../assets/index-json.js";

export { assetsNamedBy } from "../../../../assets/index-json.js";

export interface LoadedAssets {
  assets: AssetSource;
  materialsFor(doc: SceneDocument): MaterialSource;
  sizes: ReadonlyMap<string, readonly [number, number, number]>;
  count: number;
}

type IndexById = {
  models: Map<string, AssetIndex["models"][number]>;
  impostors: Map<string, AssetIndex["impostors"][number]>;
  materials: Map<string, AssetIndex["materials"][number]>;
};

export class AssetLoader {
  private readonly signal: AbortSignal | undefined;
  private readonly base: string;
  private index: Promise<IndexById | null> | undefined;
  private readonly pending = new Map<string, Promise<void>>();
  private readonly models = new Map<string, AssetGeometry>();
  private readonly impostors = new Map<string, ImpostorAsset>();
  private readonly libraryMaps = new Map<string, MaterialMaps>();
  private readonly gltf = new GLTFLoader();
  private readonly textures = new THREE.TextureLoader();

  constructor(options: { signal?: AbortSignal; base?: string } = {}) {
    this.signal = options.signal;
    this.base = options.base ?? import.meta.env.BASE_URL;
  }

  async load(needs: AssetNeeds): Promise<LoadedAssets> {
    this.index ??= this.fetchIndex();
    const index = await this.index;
    if (index !== null) {
      await Promise.all([
        ...needs.models.map((id) => this.once(`model:${id}`, index.models.get(id), (e) => this.loadModel(e))),
        ...needs.impostors.map((id) =>
          this.once(`impostor:${id}`, index.impostors.get(id), (e) => this.loadImpostor(e)),
        ),
        ...needs.materials.map((id) =>
          this.once(`material:${id}`, index.materials.get(id), (e) => this.loadMaterial(e)),
        ),
      ]);
    }
    return bundle(new Map(this.models), new Map(this.impostors), new Map(this.libraryMaps));
  }

  private url(path: string): string {
    return `${this.base}assets-src/${path}`;
  }

  private stopped(): boolean {
    return this.signal?.aborted === true;
  }

  private once<T>(key: string, entry: T | undefined, load: (entry: T) => Promise<void>): Promise<void> {
    if (entry === undefined) return Promise.resolve();
    let started = this.pending.get(key);
    if (started === undefined) {
      started = load(entry);
      this.pending.set(key, started);
    }
    return started;
  }

  private async fetchIndex(): Promise<IndexById | null> {
    try {
      const response = await fetch(this.url("index.json"), this.signal === undefined ? {} : { signal: this.signal });
      if (!response.ok) return null;
      const index = (await response.json()) as Partial<AssetIndex>;
      return {
        models: new Map((index.models ?? []).map((m) => [m.id, m])),
        impostors: new Map((index.impostors ?? []).map((i) => [i.id, i])),
        materials: new Map((index.materials ?? []).map((m) => [m.id, m])),
      };
    } catch {
      return null;
    }
  }

  private async loadModel(model: AssetIndex["models"][number]): Promise<void> {
    if (this.stopped()) return;
    try {
      const gltf = await this.gltf.loadAsync(this.url(model.path));
      if (this.stopped()) return;
      const prepared = prepareAsset(gltf.scene);
      if (prepared.triangles > 0) this.models.set(model.id, prepared);
    } catch {
      return;
    }
  }

  private async loadImpostor(entry: AssetIndex["impostors"][number]): Promise<void> {
    if (this.stopped()) return;
    try {
      const response = await fetch(this.url(entry.meta), this.signal === undefined ? {} : { signal: this.signal });
      const meta = (await response.json()) as { angles: number; size: [number, number, number] };
      if (this.stopped()) return;
      const texture = await this.textures.loadAsync(this.url(entry.atlas));
      if (this.stopped()) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      this.impostors.set(entry.id, { texture, angles: meta.angles, size: meta.size });
    } catch {
      return;
    }
  }

  private async loadMaterial(entry: AssetIndex["materials"][number]): Promise<void> {
    if (this.stopped()) return;
    const maps: MaterialMaps = {};
    await Promise.all(
      textureGroups(entry.maps).map(async ({ path, colorSpace, roles }) => {
        if (this.stopped()) return;
        try {
          const texture = await this.textures.loadAsync(this.url(path));
          if (this.stopped()) {
            texture.dispose();
            return;
          }
          texture.colorSpace = colorSpace;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          for (const role of roles) (maps as Record<string, THREE.Texture>)[role] = texture;
        } catch {
          return;
        }
      }),
    );
    if (Object.keys(maps).length > 0) this.libraryMaps.set(entry.id, maps);
  }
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
    count: entries.size + impostors.size + libraryMaps.size,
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
