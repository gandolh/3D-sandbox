import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assetIndex } from "../index-json.ts";
import { type ManifestEntry, readManifest } from "../manifest.ts";

const servedBefore = (entries: ManifestEntry[]) =>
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
  });

let root: string;

const put = async (path: string, body = "x"): Promise<void> => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), body);
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "solstice-index-"));
});
afterEach(async () => rm(root, { recursive: true, force: true }));

describe("the index the dev server serves", () => {
  it("is what it was before the builder moved, for every kind of asset", async () => {
    await put("polyhaven/ArmChair_01/ArmChair_01_2k.gltf", "{}");
    await put("polyhaven/ArmChair_01/ArmChair_01.bin");
    await put("polyhaven/ArmChair_01/textures/Armchair_01_diff_2k.jpg");
    await put("polyhaven/clay_plaster/clay_plaster_diff_2k.jpg");
    await put("polyhaven/clay_plaster/clay_plaster_nor_gl_2k.jpg");
    await put("polyhaven/clay_plaster/clay_plaster_arm_2k.jpg");
    await put("polyhaven/clay_plaster/clay_plaster_disp_2k.jpg");
    await put("ambientcg/Gravel023/Gravel023_2K-JPG_Color.jpg");
    await put("ambientcg/Gravel023/Gravel023_2K-JPG_AmbientOcclusion.jpg");
    await put("ambientcg/Gravel023/Gravel023_2K-JPG_Roughness.jpg");
    await put("polyhaven/tree_small_02/impostor/atlas.png");
    await put("polyhaven/tree_small_02/impostor/impostor.json", "{}");
    await put("polyhaven/shrub_01/shrub_01_2k.gltf", "{}");
    await put("polyhaven/shrub_01/impostor/atlas.png");
    await put("polyhaven/shrub_01/impostor/impostor.json", "{}");

    const entries = await readManifest(root);
    expect(entries).toHaveLength(5);
    expect(JSON.stringify(assetIndex(entries))).toBe(servedBefore(entries));
  });

  it("is what it was before for the assets downloaded here, whatever they are", async () => {
    const entries = await readManifest();
    expect(JSON.stringify(assetIndex(entries))).toBe(servedBefore(entries));
  });

  it("is empty, not missing, when nothing is downloaded", () => {
    expect(assetIndex([])).toEqual({ models: [], materials: [], impostors: [] });
  });
});
