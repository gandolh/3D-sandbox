import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  area,
  degToRad,
  intervalsOverlap,
  lintScene,
  loadScene,
  SCHEMA_VERSION,
  SceneDocument,
  serializeScene,
} from "../src/index.js";
import { baseScene } from "./fixtures.js";

describe("strictness", () => {
  it("rejects an unknown key rather than silently dropping it", () => {
    const doc = { ...baseScene(), thikness: 0.24 };
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it("rejects an unknown key nested inside a wall", () => {
    const doc = baseScene();
    (doc.subject!.levels![0]!.walls![0] as Record<string, unknown>).heigth = 2.7;
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it("rejects a schemaVersion it does not know", () => {
    expect(() => SceneDocument.parse({ ...baseScene(), schemaVersion: 99 })).toThrow();
  });

  it("rejects out-of-range site coordinates", () => {
    const doc = baseScene();
    doc.site.latitude = 120;
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it("rejects a malformed clock time", () => {
    const doc = baseScene();
    doc.solar.time = "25:00";
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it.each([
    ["a newline and a command", "x\n$(touch pwned) #"],
    ["a double quote", 'x"y'],
    ["a single quote", "x'y"],
    ["a space", "clay plaster"],
    ["a path separator", "../escape"],
  ])("rejects a material slug containing %s", (_, slug) => {
    const doc = baseScene();
    doc.materials = { m: { label: "M", source: "ambientcg", slug } };
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it("accepts the slugs the sources actually use", () => {
    for (const slug of ["clay_plaster", "Asphalt026A", "roof_tiles_14", "PavingStones137"]) {
      const doc = baseScene();
      doc.materials = { m: { label: "M", source: "polyhaven", slug } };
      expect(() => SceneDocument.parse(doc), slug).not.toThrow();
    }
  });
});

describe("defaults", () => {
  it("applies wall thickness, opening sill, and subject/context shells", () => {
    const parsed = SceneDocument.parse({
      schemaVersion: SCHEMA_VERSION,
      id: "bare",
      title: "Bare",
      site: {
        latitude: 0,
        longitude: 0,
        timezone: "UTC",
        terrain: { kind: "flat", material: "m" },
      },
      solar: { date: "2026-01-01", time: "09:00" },
      materials: { m: { label: "M", source: "procedural" } },
    });
    expect(parsed.subject.levels).toEqual([]);
    expect(parsed.context.scatter).toEqual([]);
    expect(parsed.shots).toEqual([]);
    expect(parsed.site.northOffset).toBe(0);
    expect(parsed.site.terrain.size).toEqual([120, 120]);
  });
});

describe("serialization", () => {
  it("round-trips through canonical JSON unchanged", () => {
    const first = SceneDocument.parse(baseScene());
    const json = serializeScene(first);
    const second = SceneDocument.parse(JSON.parse(json));
    expect(second).toEqual(first);
    expect(json.endsWith("\n")).toBe(true);
  });
});

describe("the veranda run and the shed roof", () => {
  const withPorch = (): ReturnType<typeof baseScene> => {
    const doc = baseScene();
    doc.subject = {
      ...doc.subject,
      roofs: [
        ...doc.subject!.roofs!,
        {
          id: "R-02",
          kind: "shed",
          footprint: [
            [-0.4, 8],
            [6.4, 8],
            [6.4, 10.4],
            [-0.4, 10.4],
          ],
          baseElevation: 2.2,
          pitch: 12,
          overhang: 0,
          fall: 180,
          material: "roof",
        },
      ],
      runs: [
        {
          id: "prispa",
          kind: "veranda",
          path: [
            [0, 10],
            [6, 10],
          ],
          width: 0.18,
          height: 2.2,
          spacing: 2,
          material: "wall",
        },
      ],
    };
    return doc;
  };

  it("parses a veranda and a shed roof with the bearing it falls toward", () => {
    const parsed = SceneDocument.parse(withPorch());
    expect(parsed.subject.runs[0]!.kind).toBe("veranda");
    expect(parsed.subject.roofs[1]!.kind).toBe("shed");
    expect(parsed.subject.roofs[1]!.fall).toBe(180);
  });

  it("round-trips the new kinds through canonical JSON unchanged", () => {
    const first = SceneDocument.parse(withPorch());
    expect(SceneDocument.parse(JSON.parse(serializeScene(first)))).toEqual(first);
  });

  it("adds no fall to a roof that does not declare one", () => {
    const parsed = SceneDocument.parse(baseScene());
    expect("fall" in parsed.subject.roofs[0]!).toBe(false);
    expect(serializeScene(parsed)).not.toMatch(/"fall"/);
  });

  it("rejects a run or roof kind it does not know", () => {
    const run = withPorch();
    (run.subject!.runs![0] as Record<string, unknown>).kind = "prispa";
    expect(() => SceneDocument.parse(run)).toThrow();

    const roof = withPorch();
    (roof.subject!.roofs![1] as Record<string, unknown>).kind = "lean-to";
    expect(() => SceneDocument.parse(roof)).toThrow();
  });

  it("keeps a context mass to gable, hip and flat", () => {
    const mass = {
      id: "nb",
      footprint: [
        [0, 0],
        [4, 0],
        [4, 4],
      ] as [number, number][],
      height: 3,
      material: "wall",
    };
    const doc = baseScene();
    doc.context = { masses: [{ ...mass, roofKind: "flat" }] };
    expect(() => SceneDocument.parse(doc)).not.toThrow();
    doc.context = { masses: [{ ...mass, roofKind: "shed" as never }] };
    expect(() => SceneDocument.parse(doc)).toThrow();
  });

  it.each(["villa-carpathia", "elmsgate", "greenhollow"])("still reads %s exactly as it was written", (id) => {
    const text = readFileSync(new URL(`../../../scenes/${id}.scene.json`, import.meta.url), "utf8");
    expect(serializeScene(SceneDocument.parse(JSON.parse(text)))).toBe(text);
  });
});

describe("a material's texture rotation", () => {
  const withRotation = (textureRotation: unknown): ReturnType<typeof baseScene> => {
    const doc = baseScene();
    doc.materials = {
      ...doc.materials,
      boards: { label: "Boards", source: "polyhaven", slug: "brown_planks_09", textureRotation } as never,
    };
    return doc;
  };

  it.each([0, 90, 180, 270])("accepts a quarter turn of %i degrees and writes it back unchanged", (degrees) => {
    const parsed = SceneDocument.parse(withRotation(degrees));
    expect(parsed.materials.boards!.textureRotation).toBe(degrees);
    expect(SceneDocument.parse(JSON.parse(serializeScene(parsed)))).toEqual(parsed);
  });

  it.each([45, -90, 360, 90.5, "90", null])("rejects %j, naming the four values it takes", (degrees) => {
    const result = SceneDocument.safeParse(withRotation(degrees));
    expect(result.success).toBe(false);
    expect(result.error!.issues).toHaveLength(1);
    expect(result.error!.issues[0]!.path).toEqual(["materials", "boards", "textureRotation"]);
    expect(result.error!.issues[0]!.message).toBe("texture rotation: 0, 90, 180 or 270 degrees");
    expect(() => loadScene(withRotation(degrees))).toThrow(/textureRotation.*0, 90, 180 or 270 degrees/);
  });

  it("adds no rotation to a material that does not declare one", () => {
    const parsed = SceneDocument.parse(baseScene());
    expect("textureRotation" in parsed.materials.wall!).toBe(false);
    expect(serializeScene(parsed)).not.toMatch(/textureRotation/);
  });
});

describe("geometry helpers", () => {
  it("computes polygon area regardless of winding", () => {
    const cw = [
      [0, 0],
      [0, 4],
      [3, 4],
      [3, 0],
    ] as const;
    const ccw = [...cw].reverse();
    expect(area(cw)).toBeCloseTo(12);
    expect(area(ccw)).toBeCloseTo(12);
  });

  it("treats touching intervals as non-overlapping", () => {
    expect(intervalsOverlap(0, 1, 1, 2)).toBe(false);
    expect(intervalsOverlap(0, 1.5, 1, 2)).toBe(true);
  });

  it("converts degrees to radians", () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI);
  });
});

describe("the committed villa-carpathia scene", () => {
  const json = JSON.parse(
    readFileSync(new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url), "utf8"),
  ) as unknown;

  it("parses and lints clean", () => {
    const { document, findings } = loadScene(json);
    expect(findings).toEqual([]);
    expect(document.id).toBe("villa-carpathia");
  });

  it("still lints clean against its own asset list", () => {
    const { document } = loadScene(json);
    const assets = new Set([
      ...document.subject.placements.map((p) => p.asset),
      ...document.context.scatter.flatMap((s) => s.assets),
    ]);
    expect(lintScene(document, { knownAssets: assets })).toEqual([]);
  });

  it("is regenerated from source — rebuild scenes if this fails", () => {
    const { document } = loadScene(json);
    expect(serializeScene(document)).toBe(
      readFileSync(new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url), "utf8"),
    );
  });
});
