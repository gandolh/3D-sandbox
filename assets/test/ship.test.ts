import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { SceneDocument } from "@solstice/schema";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assetsNamedBy } from "../index-json.ts";
import { readManifest } from "../manifest.ts";
import { oneK, planShipment, type Resizer, writeShipment } from "../ship.ts";

let root: string;
let out: string;

const put = async (path: string, body = "x"): Promise<void> => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), body);
};

const model = async (id: string, extra = ""): Promise<void> => {
  const slug = id.split("/")[1] ?? id;
  await put(
    `${id}/${slug}_2k.gltf`,
    JSON.stringify({
      buffers: [{ uri: `${slug}.bin` }],
      images: [{ uri: `textures/${slug}_diff_2k.jpg` }, { uri: "data:image/png;base64,AAAA" }],
    }),
  );
  await put(`${id}/${slug}.bin`, `mesh${extra}`);
  await put(`${id}/textures/${slug}_diff_2k.jpg`);
};

const scene = (parts: {
  placements?: string[];
  scatter?: string[];
  materials?: [string, string][];
}): Parameters<typeof planShipment>[2][number] =>
  ({
    subject: { placements: (parts.placements ?? []).map((asset, i) => ({ id: `p${i}`, asset })) },
    context: { scatter: parts.scatter === undefined ? [] : [{ id: "s", assets: parts.scatter }] },
    materials: Object.fromEntries(
      (parts.materials ?? []).map(([source, slug], i) => [`m${i}`, { label: "M", source, slug }]),
    ),
  }) as never;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "solstice-ship-"));
  out = await mkdtemp(join(tmpdir(), "solstice-ship-out-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
  await rm(out, { recursive: true, force: true });
});

describe("what the web build ships", () => {
  it("copies a placement's model with its buffer, and sends the textures it references to the 1k pass", async () => {
    await model("polyhaven/ArmChair_01");
    await put("polyhaven/ArmChair_01/textures/unreferenced_2k.jpg");
    const plan = await planShipment(root, await readManifest(root), [scene({ placements: ["polyhaven/ArmChair_01"] })]);

    expect(plan.files.map((f) => f.path).sort()).toEqual([
      "polyhaven/ArmChair_01/ArmChair_01.bin",
      "polyhaven/ArmChair_01/ArmChair_01_2k.gltf",
    ]);
    expect(plan.textures).toEqual(["polyhaven/ArmChair_01/textures/ArmChair_01_diff_2k.jpg"]);
    expect(plan.entries).toEqual([
      { id: "polyhaven/ArmChair_01", source: "polyhaven", slug: "ArmChair_01", gltf: "ArmChair_01_2k.gltf" },
    ]);
  });

  it("resizes only the images a shipped glTF references, and ships an image it cannot resize as it is", async () => {
    await put(
      "polyhaven/CoffeeTable_01/CoffeeTable_01_2k.gltf",
      JSON.stringify({
        buffers: [{ uri: "CoffeeTable_01.bin" }],
        images: [
          { uri: "textures/CoffeeTable_01_diff_2k.jpg" },
          { uri: "textures/CoffeeTable_01_nor_gl_2k.png" },
          { uri: "textures/CoffeeTable_01_arm_2k.ktx2" },
          { uri: "textures/CoffeeTable_01_diff_2k.jpg" },
        ],
      }),
    );
    for (const file of ["CoffeeTable_01.bin", ...["diff_2k.jpg", "nor_gl_2k.png", "arm_2k.ktx2", "spare_2k.jpg"]]) {
      await put(`polyhaven/CoffeeTable_01/${file.endsWith(".bin") ? file : `textures/CoffeeTable_01_${file}`}`);
    }
    await model("polyhaven/shrub_01");
    await model("polyhaven/tree_small_02", "x".repeat(5000));
    await model("polyhaven/painted_wooden_bench");
    const plan = await planShipment(
      root,
      await readManifest(root),
      [
        scene({
          placements: ["polyhaven/CoffeeTable_01", "polyhaven/tree_small_02"],
          scatter: ["polyhaven/shrub_01"],
        }),
      ],
      2000,
    );

    expect(plan.textures).toEqual([
      "polyhaven/CoffeeTable_01/textures/CoffeeTable_01_diff_2k.jpg",
      "polyhaven/CoffeeTable_01/textures/CoffeeTable_01_nor_gl_2k.png",
    ]);
    expect(plan.files.map((f) => f.path)).toEqual([
      "polyhaven/CoffeeTable_01/CoffeeTable_01_2k.gltf",
      "polyhaven/CoffeeTable_01/CoffeeTable_01.bin",
      "polyhaven/CoffeeTable_01/textures/CoffeeTable_01_arm_2k.ktx2",
    ]);
    expect(plan.tooHeavy.map((t) => t.id)).toEqual(["polyhaven/tree_small_02"]);
  });

  it("ships a scatter asset's impostor, never its model", async () => {
    await model("polyhaven/tree_small_02");
    await put("polyhaven/tree_small_02/impostor/atlas.png");
    await put("polyhaven/tree_small_02/impostor/impostor.json", "{}");
    await model("polyhaven/shrub_01");
    const plan = await planShipment(root, await readManifest(root), [
      scene({ scatter: ["polyhaven/tree_small_02", "polyhaven/shrub_01"] }),
    ]);

    expect(plan.files).toEqual([
      { path: "polyhaven/tree_small_02/impostor/atlas.png", kind: "impostor" },
      { path: "polyhaven/tree_small_02/impostor/impostor.json", kind: "impostor" },
    ]);
    expect(plan.entries.map((e) => e.gltf)).toEqual([undefined]);
    expect(plan.missing).toEqual([]);
  });

  it("ships the maps the loader reads at 1k, the ARM file once, and never displacement", async () => {
    for (const map of ["diff", "nor_gl", "arm", "disp"]) await put(`polyhaven/clay_plaster/clay_plaster_${map}_2k.jpg`);
    const plan = await planShipment(root, await readManifest(root), [
      scene({ materials: [["polyhaven", "clay_plaster"]] }),
    ]);

    expect(plan.maps.map((m) => m.from).sort()).toEqual([
      "polyhaven/clay_plaster/clay_plaster_arm_2k.jpg",
      "polyhaven/clay_plaster/clay_plaster_diff_2k.jpg",
      "polyhaven/clay_plaster/clay_plaster_nor_gl_2k.jpg",
    ]);
    expect(plan.entries[0]?.maps).toEqual({
      map: "clay_plaster_diff_1k.jpg",
      normalMap: "clay_plaster_nor_gl_1k.jpg",
      roughnessMap: "clay_plaster_arm_1k.jpg",
      metalnessMap: "clay_plaster_arm_1k.jpg",
      aoMap: "clay_plaster_arm_1k.jpg",
    });
  });

  it("names a missing asset and leaves it out of the index", async () => {
    await model("polyhaven/ArmChair_01");
    const plan = await planShipment(root, await readManifest(root), [
      scene({
        placements: ["polyhaven/ArmChair_01", "polyhaven/CoffeeTable_01"],
        materials: [["ambientcg", "PavingStones137"]],
      }),
    ]);

    expect(plan.missing).toEqual(["ambientcg/PavingStones137", "polyhaven/CoffeeTable_01"]);
    expect(plan.entries.map((e) => e.id)).toEqual(["polyhaven/ArmChair_01"]);
  });

  it("counts a model whose glTF names a file that is not there as missing", async () => {
    await model("polyhaven/ArmChair_01");
    await rm(join(root, "polyhaven/ArmChair_01/ArmChair_01.bin"));
    const plan = await planShipment(root, await readManifest(root), [scene({ placements: ["polyhaven/ArmChair_01"] })]);

    expect(plan.missing).toEqual(["polyhaven/ArmChair_01"]);
    expect(plan.files).toEqual([]);
  });

  it("leaves out a model over the size limit and names it", async () => {
    await model("polyhaven/tree_small_02", "x".repeat(200));
    const plan = await planShipment(
      root,
      await readManifest(root),
      [scene({ placements: ["polyhaven/tree_small_02"] })],
      100,
    );

    expect(plan.tooHeavy.map((t) => t.id)).toEqual(["polyhaven/tree_small_02"]);
    expect(plan.tooHeavy[0]?.bytes).toBeGreaterThan(100);
    expect(plan.files).toEqual([]);
    expect(plan.entries).toEqual([]);
  });
});

describe("a 1k map's name", () => {
  it("follows the library's own naming", () => {
    expect(oneK("clay_plaster_nor_gl_2k.jpg")).toBe("clay_plaster_nor_gl_1k.jpg");
    expect(oneK("Asphalt026A_2K-JPG_NormalGL.jpg")).toBe("Asphalt026A_1K-JPG_NormalGL.jpg");
  });

  it("gets a suffix when the file does not say its size", () => {
    expect(oneK("wall_colour.png")).toBe("wall_colour_1k.png");
  });
});

describe("writing the shipment", () => {
  const counting = (): Resizer & { calls: number } => {
    const resizer = {
      settings: "test",
      calls: 0,
      async run(input: string, output: string) {
        resizer.calls++;
        await writeFile(output, `small ${await readFile(input, "utf8")}`);
      },
    };
    return resizer;
  };

  const bytesOfGltf = async (): Promise<number> =>
    Buffer.byteLength(await readFile(join(root, "polyhaven/ArmChair_01/ArmChair_01_2k.gltf")));

  const plaster = async () => {
    for (const map of ["diff", "arm"]) await put(`polyhaven/clay_plaster/clay_plaster_${map}_2k.jpg`, map);
    return planShipment(root, await readManifest(root), [scene({ materials: [["polyhaven", "clay_plaster"]] })]);
  };

  it("writes the 1k maps and an index that points at them", async () => {
    const plan = await plaster();
    const shipped = await writeShipment(plan, { from: root, to: out, cache: join(out, ".cache") }, counting());

    expect(await readFile(join(out, "polyhaven/clay_plaster/clay_plaster_diff_1k.jpg"), "utf8")).toBe("small diff");
    expect(await readdir(join(out, "polyhaven/clay_plaster"))).not.toContain("clay_plaster_diff_2k.jpg");
    const index = JSON.parse(await readFile(join(out, "index.json"), "utf8")) as typeof shipped.index;
    expect(index.materials[0]?.maps.map).toBe("polyhaven/clay_plaster/clay_plaster_diff_1k.jpg");
    expect(shipped.bytes.total).toBe(shipped.bytes.maps + shipped.bytes.index);
  });

  it("resizes nothing the second time", async () => {
    const plan = await plaster();
    const cache = join(out, ".cache");
    const first = counting();
    await writeShipment(plan, { from: root, to: join(out, "a"), cache }, first);
    const second = counting();
    const again = await writeShipment(plan, { from: root, to: join(out, "b"), cache }, second);

    expect(first.calls).toBe(2);
    expect(second.calls).toBe(0);
    expect(again.reused).toBe(2);
    expect(await readFile(join(out, "b/polyhaven/clay_plaster/clay_plaster_arm_1k.jpg"), "utf8")).toBe("small arm");
  });

  it("writes a glTF's textures at 1k under their own names, counted with the models", async () => {
    await model("polyhaven/ArmChair_01");
    const plan = await planShipment(root, await readManifest(root), [scene({ placements: ["polyhaven/ArmChair_01"] })]);
    const cache = join(out, ".cache");
    const first = counting();
    const shipped = await writeShipment(plan, { from: root, to: join(out, "a"), cache }, first);
    const again = await writeShipment(plan, { from: root, to: join(out, "b"), cache }, counting());

    const texture = "polyhaven/ArmChair_01/textures/ArmChair_01_diff_2k.jpg";
    expect(await readFile(join(out, "a", texture), "utf8")).toBe("small x");
    expect(await readFile(join(root, texture), "utf8")).toBe("x");
    expect(await readdir(join(out, "a/polyhaven/ArmChair_01/textures"))).toEqual(["ArmChair_01_diff_2k.jpg"]);
    expect(first.calls).toBe(1);
    expect(again.reused).toBe(1);
    expect(shipped.bytes.models).toBe("mesh".length + "small x".length + (await bytesOfGltf()));
    expect(shipped.bytes.maps).toBe(0);
    expect(shipped.index.models).toEqual([
      { id: "polyhaven/ArmChair_01", path: "polyhaven/ArmChair_01/ArmChair_01_2k.gltf" },
    ]);
  });

  it("ships a glTF texture the resize cannot read as it is, under the same name", async () => {
    await model("polyhaven/ArmChair_01");
    const plan = await planShipment(root, await readManifest(root), [scene({ placements: ["polyhaven/ArmChair_01"] })]);
    const failing: Resizer = { settings: "test", run: () => Promise.reject(new Error("unsupported")) };
    const shipped = await writeShipment(plan, { from: root, to: out, cache: join(out, ".cache") }, failing);

    const texture = "polyhaven/ArmChair_01/textures/ArmChair_01_diff_2k.jpg";
    expect(shipped.asIs).toEqual([texture]);
    expect(await readFile(join(out, texture), "utf8")).toBe("x");
  });

  it("ships a map the resize cannot read as it is, and the index follows", async () => {
    const plan = await plaster();
    const failing: Resizer = {
      settings: "test",
      run: async (input, output) =>
        input.includes("arm") ? Promise.reject(new Error("unsupported")) : writeFile(output, "small"),
    };
    const shipped = await writeShipment(plan, { from: root, to: out, cache: join(out, ".cache") }, failing);

    expect(shipped.asIs).toEqual(["polyhaven/clay_plaster/clay_plaster_arm_2k.jpg"]);
    expect(shipped.index.materials[0]?.maps.aoMap).toBe("polyhaven/clay_plaster/clay_plaster_arm_2k.jpg");
    expect(await readFile(join(out, "polyhaven/clay_plaster/clay_plaster_arm_2k.jpg"), "utf8")).toBe("arm");
  });
});

describe("a clone with nothing downloaded", () => {
  it("still writes an index, empty, and names what it left out", async () => {
    const plan = await planShipment(root, await readManifest(root), [
      scene({
        placements: ["polyhaven/ArmChair_01"],
        scatter: ["polyhaven/tree_small_02"],
        materials: [["polyhaven", "clay_plaster"]],
      }),
    ]);
    const to = join(out, "dist", "assets-src");
    const shipped = await writeShipment(
      plan,
      { from: root, to, cache: join(out, ".cache") },
      {
        settings: "test",
        run: () => Promise.reject(new Error("never called")),
      },
    );

    expect(plan.missing).toEqual(["polyhaven/ArmChair_01", "polyhaven/clay_plaster"]);
    expect(JSON.parse(await readFile(join(to, "index.json"), "utf8"))).toEqual({
      models: [],
      materials: [],
      impostors: [],
    });
    expect(shipped.bytes.total).toBe(shipped.bytes.index);
  });
});

describe("the bundled scenes against what is downloaded here", () => {
  it("ship or name every asset the loader will ask for", async () => {
    const scenesDir = join(import.meta.dirname, "..", "..", "scenes");
    const docs = await Promise.all(
      (await readdir(scenesDir))
        .filter((f) => f.endsWith(".scene.json"))
        .map(async (f) => SceneDocument.parse(JSON.parse(await readFile(join(scenesDir, f), "utf8")))),
    );
    const manifest = await readManifest();
    const plan = await planShipment(join(import.meta.dirname, "..", "..", "assets-src"), manifest, docs);
    const shipped = new Map(plan.entries.map((e) => [e.id, e]));
    const accounted = new Set([...plan.missing, ...plan.tooHeavy.map((t) => t.id)]);
    const hasImpostor = new Set(manifest.filter((e) => e.impostor !== undefined).map((e) => e.id));

    for (const doc of docs) {
      const needs = assetsNamedBy(doc);
      for (const id of needs.models) expect(shipped.get(id)?.gltf !== undefined || accounted.has(id), id).toBe(true);
      for (const id of needs.materials) expect(shipped.get(id)?.maps !== undefined || accounted.has(id), id).toBe(true);
      for (const id of needs.impostors.filter((i) => hasImpostor.has(i))) {
        expect(shipped.get(id)?.impostor, id).toBeDefined();
      }
    }
  });
});
