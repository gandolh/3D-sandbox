import { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import elmsgateJson from "../../../scenes/elmsgate.scene.json";
import greenhollowJson from "../../../scenes/greenhollow.scene.json";
import villaJson from "../../../scenes/villa-carpathia.scene.json";
import { AssetLoader, assetsNamedBy } from "../src/engine/AssetLoader.js";

const respondWith = (impl: (url: string) => Response | Promise<Response>) =>
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => Promise.resolve(impl(String(input))));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

const needs = (parts: { models?: string[]; impostors?: string[]; materials?: string[] }) => ({
  models: parts.models ?? [],
  impostors: parts.impostors ?? [],
  materials: parts.materials ?? [],
});

const loadAssets = (wanted: ReturnType<typeof needs>, signal?: AbortSignal) =>
  new AssetLoader(signal === undefined ? {} : { signal }).load(wanted);

const PLASTER = needs({ materials: ["polyhaven/clay_plaster"] });

describe("loadAssets", () => {
  it("yields an empty source when there is no index", async () => {
    respondWith(() => new Response("not found", { status: 404 }));
    const loaded = await loadAssets(needs({ models: ["polyhaven/anything"], impostors: ["polyhaven/anything"] }));
    expect(loaded.assets.get("polyhaven/anything")).toBeUndefined();
    expect(loaded.assets.impostor?.("polyhaven/anything")).toBeUndefined();
    expect(loaded.count).toBe(0);
  });

  it("yields an empty source when the fetch itself throws", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    const loaded = await loadAssets(needs({ models: ["x/y"] }));
    expect(loaded.assets.get("x/y")).toBeUndefined();
  });

  it("survives an index that lists a model which does not load", async () => {
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ models: [{ id: "a/b", path: "a/b/b.gltf" }] })
        : new Response("nope", { status: 500 }),
    );
    const loaded = await loadAssets(needs({ models: ["a/b"] }));
    expect(loaded.assets.get("a/b")).toBeUndefined();
  });

  it("survives an impostor whose metadata is missing", async () => {
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ impostors: [{ id: "a/t", atlas: "a/t/atlas.png", meta: "a/t/m.json" }] })
        : new Response("nope", { status: 404 }),
    );
    const loaded = await loadAssets(needs({ impostors: ["a/t"] }));
    expect(loaded.assets.impostor?.("a/t")).toBeUndefined();
  });

  it("yields no maps when the library holds none", async () => {
    respondWith((url) => (url.endsWith("index.json") ? json({ materials: [] }) : new Response("", { status: 404 })));
    const loaded = await loadAssets(PLASTER);
    const source = loaded.materialsFor({
      materials: { wall: { label: "W", source: "polyhaven", slug: "clay_plaster" } },
    } as never);
    expect(source.maps("wall")).toBeUndefined();
  });
});

describe("where the loader fetches from", () => {
  const fetched = () => {
    const urls: string[] = [];
    respondWith((url) => {
      urls.push(url);
      return url.endsWith("index.json")
        ? json({ impostors: [{ id: "a/tree", atlas: "a/tree/atlas.png", meta: "a/tree/m.json" }] })
        : json({ angles: 16, size: [1, 1, 1] });
    });
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation(async (url) => {
      urls.push(url);
      return Promise.resolve(new THREE.Texture());
    });
    return urls;
  };

  it("is the app's base, so the dev server's root keeps working", async () => {
    const urls = fetched();
    await new AssetLoader().load(needs({ impostors: ["a/tree"] }));
    expect(urls).toEqual(["/assets-src/index.json", "/assets-src/a/tree/m.json", "/assets-src/a/tree/atlas.png"]);
  });

  it("is under the live site's base when the app is built for one", async () => {
    const urls = fetched();
    await new AssetLoader({ base: "/solstice/" }).load(needs({ impostors: ["a/tree"] }));
    expect(urls.every((url) => url.startsWith("/solstice/assets-src/"))).toBe(true);
    expect(urls).toHaveLength(3);
  });
});

describe("one scene's assets", () => {
  const scenes = {
    elmsgate: SceneDocument.parse(elmsgateJson),
    greenhollow: SceneDocument.parse(greenhollowJson),
    villa: SceneDocument.parse(villaJson),
  };

  const libraryOfEveryScene = () => {
    const all = Object.values(scenes).map(assetsNamedBy);
    const urls: string[] = [];
    respondWith((url) => {
      urls.push(url);
      if (!url.endsWith("index.json")) return json({ angles: 16, size: [1, 1, 1] });
      return json({
        models: all.flatMap((n) => n.models).map((id) => ({ id, path: `${id}/model.gltf` })),
        impostors: all
          .flatMap((n) => n.impostors)
          .map((id) => ({ id, atlas: `${id}/atlas.png`, meta: `${id}/m.json` })),
        materials: all.flatMap((n) => n.materials).map((id) => ({ id, maps: { map: `${id}/colour.jpg` } })),
      });
    });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
    vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async (url) => {
      urls.push(url);
      return Promise.resolve({ scene }) as never;
    });
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation(async (url) => {
      urls.push(url);
      return Promise.resolve(new THREE.Texture());
    });
    return urls;
  };

  it("are all Elmsgate fetches: nothing only Greenhollow names", async () => {
    const urls = libraryOfEveryScene();
    const elmsgate = assetsNamedBy(scenes.elmsgate);
    const greenhollow = assetsNamedBy(scenes.greenhollow);
    const theirs = [...greenhollow.models, ...greenhollow.materials].filter(
      (id) => ![...elmsgate.models, ...elmsgate.impostors, ...elmsgate.materials].includes(id),
    );
    expect(theirs).toContain("polyhaven/painted_wooden_sofa");
    expect(theirs).toContain("polyhaven/leafy_grass");

    const loaded = await new AssetLoader().load(elmsgate);

    for (const id of theirs)
      expect(
        urls.filter((url) => url.includes(`/${id}/`)),
        id,
      ).toEqual([]);
    for (const id of elmsgate.models) expect(loaded.assets.get(id), id).toBeDefined();
    expect(urls.some((url) => url.includes("/polyhaven/clay_plaster/"))).toBe(true);
  });

  it("loads a scatter asset's impostor, never its model", async () => {
    const urls = libraryOfEveryScene();
    await new AssetLoader().load(needs({ impostors: ["polyhaven/tree_small_02"] }));
    expect(urls.filter((url) => url.includes("tree_small_02"))).toEqual([
      "/assets-src/polyhaven/tree_small_02/m.json",
      "/assets-src/polyhaven/tree_small_02/atlas.png",
    ]);
  });

  it("are kept when the next scene opens, and fetched once", async () => {
    const urls = libraryOfEveryScene();
    const loader = new AssetLoader();
    const greenhollow = assetsNamedBy(scenes.greenhollow);
    await loader.load(greenhollow);
    const before = urls.length;
    const villa = await loader.load(assetsNamedBy(scenes.villa));
    await loader.load(greenhollow);

    const loadedAlready = [...greenhollow.models, ...greenhollow.impostors, ...greenhollow.materials];
    expect(urls.slice(before).filter((url) => loadedAlready.some((id) => url.includes(`/${id}/`)))).toEqual([]);
    expect(urls.filter((url) => url.endsWith("index.json"))).toHaveLength(1);
    expect(villa.assets.get("polyhaven/ArmChair_01")).toBeDefined();
    expect(villa.sizes.has("polyhaven/painted_wooden_bench")).toBe(true);
  });
});

describe("the library outlives any one document", () => {
  const stubLoaders = () => {
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation(async () =>
      Promise.resolve(new THREE.Texture()),
    );
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.8)));
    vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async () => Promise.resolve({ scene }) as never);
  };

  const docWith = (materials: Record<string, { source: string; slug: string }>) =>
    ({
      materials: Object.fromEntries(Object.entries(materials).map(([id, m]) => [id, { label: id, ...m }])),
    }) as never;

  it("resolves each document's own material ids against the same library", async () => {
    stubLoaders();
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ materials: [{ id: "polyhaven/clay_plaster", maps: { map: "p.png" } }] })
        : new Response("", { status: 404 }),
    );
    const loaded = await loadAssets(PLASTER);

    const first = loaded.materialsFor(docWith({ "plaster-lime": { source: "polyhaven", slug: "clay_plaster" } }));
    const second = loaded.materialsFor(docWith({ "render-stucco": { source: "polyhaven", slug: "clay_plaster" } }));

    expect(first.maps("plaster-lime")).toBeDefined();
    expect(second.maps("render-stucco")).toBeDefined();
    expect(second.maps("plaster-lime")).toBeUndefined();
    expect(first.maps("plaster-lime")).toBeDefined();
    expect(first.maps("render-stucco")).toBeUndefined();
  });

  it("reports every model it has loaded so far, not one document's slice", async () => {
    stubLoaders();
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({
            models: [
              { id: "a/table", path: "a/table.gltf" },
              { id: "a/bench", path: "a/bench.gltf" },
            ],
          })
        : new Response("", { status: 404 }),
    );
    const loader = new AssetLoader();
    await loader.load(needs({ models: ["a/table"] }));
    const loaded = await loader.load(needs({ models: ["a/bench"] }));

    expect([...loaded.sizes.keys()].sort()).toEqual(["a/bench", "a/table"]);
    expect(loaded.sizes.get("a/bench")?.map((n) => Number(n.toFixed(3)))).toEqual([1.2, 0.75, 0.8]);
    expect(loaded.count).toBe(2);
  });
});

describe("loadAssets, when the assets are there", () => {
  const meshScene = (w = 1.2, h = 0.75, d = 0.8) => {
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d)));
    return scene;
  };

  const stubGltf = (scene: THREE.Scene) =>
    vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async () => Promise.resolve({ scene }) as never);

  const stubTextures = () =>
    vi
      .spyOn(THREE.TextureLoader.prototype, "loadAsync")
      .mockImplementation(async () => Promise.resolve(new THREE.Texture()));

  it("admits a model that carries geometry", async () => {
    stubGltf(meshScene());
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ models: [{ id: "a/table", path: "a/table.gltf" }] })
        : new Response("", { status: 404 }),
    );
    const loaded = await loadAssets(needs({ models: ["a/table"] }));
    const asset = loaded.assets.get("a/table");
    expect(asset).toBeDefined();
    expect(asset!.triangles).toBeGreaterThan(0);
    expect(asset!.size.map((n) => Number(n.toFixed(3)))).toEqual([1.2, 0.75, 0.8]);
  });

  it("gates out a glTF that parses but carries no mesh", async () => {
    stubGltf(new THREE.Scene());
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ models: [{ id: "a/empty", path: "a/empty.gltf" }] })
        : new Response("", { status: 404 }),
    );
    const loaded = await loadAssets(needs({ models: ["a/empty"] }));
    expect(loaded.assets.get("a/empty")).toBeUndefined();
    expect(loaded.sizes.has("a/empty")).toBe(false);
  });

  it("assigns colour space by the map's role, not to every map alike", async () => {
    stubTextures();
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({
            materials: [
              {
                id: "polyhaven/clay_plaster",
                maps: { map: "c.png", normalMap: "n.png", roughnessMap: "r.png" },
              },
            ],
          })
        : new Response("", { status: 404 }),
    );
    const loaded = await loadAssets(PLASTER);
    const maps = loaded
      .materialsFor({
        materials: { wall: { label: "W", source: "polyhaven", slug: "clay_plaster" } },
      } as never)
      .maps("wall");

    expect(maps!.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(maps!.normalMap!.colorSpace).toBe(THREE.NoColorSpace);
    expect(maps!.roughnessMap!.colorSpace).toBe(THREE.NoColorSpace);
  });

  it("builds the library key as source/slug, and fails if that changes", async () => {
    stubTextures();
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ materials: [{ id: "polyhaven/clay_plaster", maps: { map: "c.png" } }] })
        : new Response("", { status: 404 }),
    );
    const loaded = await loadAssets(PLASTER);
    const source = loaded.materialsFor({
      materials: {
        wall: { label: "W", source: "polyhaven", slug: "clay_plaster" },
        decoy: { label: "D", source: "clay_plaster", slug: "polyhaven" },
      },
    } as never);

    expect(source.maps("wall")).toBeDefined();
    expect(source.maps("decoy")).toBeUndefined();
  });

  it("loads an impostor atlas and its metadata together", async () => {
    stubTextures();
    respondWith((url) => {
      if (url.endsWith("index.json")) {
        return json({ impostors: [{ id: "a/tree", atlas: "a/atlas.png", meta: "a/m.json" }] });
      }
      if (url.endsWith("m.json")) return json({ angles: 16, size: [2.9, 4.6, 4.3] });
      return new Response("", { status: 404 });
    });
    const loaded = await loadAssets(needs({ impostors: ["a/tree"] }));
    const impostor = loaded.assets.impostor?.("a/tree");
    expect(impostor).toBeDefined();
    expect(impostor!.angles).toBe(16);
    expect(impostor!.size).toEqual([2.9, 4.6, 4.3]);
    expect(impostor!.texture.generateMipmaps).toBe(false);
    expect(impostor!.texture.wrapS).toBe(THREE.ClampToEdgeWrapping);
  });
});

describe("a texture shared between roles", () => {
  const ARM = {
    map: "p/clay_plaster_diff_2k.jpg",
    normalMap: "p/clay_plaster_nor_gl_2k.jpg",
    roughnessMap: "p/clay_plaster_arm_2k.jpg",
    metalnessMap: "p/clay_plaster_arm_2k.jpg",
    aoMap: "p/clay_plaster_arm_2k.jpg",
  };

  const libraryWith = (maps: Record<string, string>) =>
    respondWith((url) =>
      url.endsWith("index.json")
        ? json({ materials: [{ id: "polyhaven/clay_plaster", maps }] })
        : new Response("", { status: 404 }),
    );

  const wallMaps = async (signal?: AbortSignal) =>
    (await loadAssets(PLASTER, signal))
      .materialsFor({
        materials: { wall: { label: "W", source: "polyhaven", slug: "clay_plaster" } },
      } as never)
      .maps("wall");

  it("is loaded once and filled into all three ARM roles", async () => {
    const load = vi
      .spyOn(THREE.TextureLoader.prototype, "loadAsync")
      .mockImplementation(async () => new THREE.Texture());
    libraryWith(ARM);
    const maps = await wallMaps();

    const urls = load.mock.calls.map(([url]) => url);
    expect(urls.filter((u) => u.includes("_arm_"))).toHaveLength(1);
    expect(urls).toHaveLength(3);
    expect(maps!.roughnessMap).toBeDefined();
    expect(maps!.metalnessMap).toBe(maps!.roughnessMap);
    expect(maps!.aoMap).toBe(maps!.roughnessMap);
    expect(maps!.aoMap!.colorSpace).toBe(THREE.NoColorSpace);
  });

  it("is not shared across a colour-space boundary", async () => {
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation(async () => new THREE.Texture());
    libraryWith({ map: "p/one.jpg", roughnessMap: "p/one.jpg" });
    const maps = await wallMaps();

    expect(maps!.map).not.toBe(maps!.roughnessMap);
    expect(maps!.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(maps!.roughnessMap!.colorSpace).toBe(THREE.NoColorSpace);
  });

  it("is disposed exactly once when the load is abandoned", async () => {
    const controller = new AbortController();
    const made: THREE.Texture[] = [];
    vi.spyOn(THREE.TextureLoader.prototype, "loadAsync").mockImplementation(async () => {
      const texture = new THREE.Texture<HTMLImageElement>();
      made.push(texture);
      controller.abort();
      return texture;
    });
    libraryWith(ARM);
    const disposals = new Map<THREE.Texture, number>();
    vi.spyOn(THREE.Texture.prototype, "dispose").mockImplementation(function (this: THREE.Texture) {
      disposals.set(this, (disposals.get(this) ?? 0) + 1);
    });

    expect(await wallMaps(controller.signal)).toBeUndefined();
    expect(made.length).toBeGreaterThan(0);
    for (const texture of made) expect(disposals.get(texture)).toBe(1);
  });
});
