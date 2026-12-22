import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { safeEncode } from "zod";
import {
  area,
  degToRad,
  FIXTURE_KINDS,
  FIXTURE_SIZES,
  type FixtureInput,
  fixtureFootprint,
  fixtureLevel,
  intervalsOverlap,
  Level,
  lintScene,
  loadScene,
  SCHEMA_VERSION,
  SceneDocument,
  type SceneDocumentInput,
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

  it.each(["Europe/Bucharest", "UTC"])("accepts the time zone %s", (timezone) => {
    const doc = baseScene();
    doc.site.timezone = timezone;
    expect(SceneDocument.parse(doc).site.timezone).toBe(timezone);
  });

  it("refuses a misspelled time zone, naming it and where it is", () => {
    const doc = baseScene();
    doc.site.timezone = "Europe/Bucurest";
    const issues = SceneDocument.safeParse(doc).error?.issues;
    expect(issues?.map((issue) => [issue.path.join("."), issue.message])).toEqual([
      ["site.timezone", 'unknown time zone "Europe/Bucurest", expected a name like "Europe/Bucharest"'],
    ]);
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

describe("a placement's tilt", () => {
  const withTilt = (rotationX: unknown): ReturnType<typeof baseScene> => {
    const doc = baseScene();
    doc.subject!.placements = [
      {
        id: "plate",
        asset: "polyhaven/carved_wooden_plate",
        position: [1, 1.6, 2],
        rotationY: 180,
        rotationX,
      } as never,
    ];
    return doc;
  };

  it.each([-90, -12.5, 0, 45, 90])("accepts a tilt of %d degrees and writes it back unchanged", (degrees) => {
    const parsed = SceneDocument.parse(withTilt(degrees));
    expect(parsed.subject.placements[0]!.rotationX).toBe(degrees);
    expect(SceneDocument.parse(JSON.parse(serializeScene(parsed)))).toEqual(parsed);
  });

  it.each([-90.5, 91, 180, -360])("rejects %d degrees, naming the range", (degrees) => {
    const result = SceneDocument.safeParse(withTilt(degrees));
    expect(result.success).toBe(false);
    expect(result.error!.issues).toHaveLength(1);
    expect(result.error!.issues[0]!.path).toEqual(["subject", "placements", 0, "rotationX"]);
    expect(result.error!.issues[0]!.message).toBe("tilt: -90 to 90 degrees");
    expect(() => loadScene(withTilt(degrees))).toThrow(/rotationX.*-90 to 90 degrees/);
  });

  it("writes the tilt after the turn, and nothing for a placement that has none", () => {
    const tilted = serializeScene(SceneDocument.parse(withTilt(90)));
    expect(tilted).toMatch(/"rotationY": 180,\n\s+"rotationX": 90,\n\s+"scale": 1/);
    const doc = baseScene();
    doc.subject!.placements = [{ id: "plate", asset: "polyhaven/carved_wooden_plate", position: [1, 1.6, 2] }];
    const level = SceneDocument.parse(doc);
    expect("rotationX" in level.subject.placements[0]!).toBe(false);
    expect(serializeScene(level)).not.toMatch(/rotationX/);
  });
});

describe("a room's floor finish and the fitted fixtures", () => {
  const withFixtures = (fixtures: FixtureInput[], floor?: string): ReturnType<typeof baseScene> => {
    const doc = baseScene();
    doc.materials = { ...doc.materials, oak: { label: "Oak", source: "procedural", baseColor: "#A8784A" } };
    const level = doc.subject!.levels![0]!;
    level.rooms = [
      {
        id: "kitchen",
        name: "Kitchen",
        use: "kitchen",
        polygon: [
          [0.12, 0.12],
          [5.88, 0.12],
          [5.88, 7.88],
          [0.12, 7.88],
        ],
        ...(floor === undefined ? {} : { floor }),
      },
    ];
    doc.subject = { ...doc.subject, fixtures };
    return doc;
  };

  it.each(["villa-carpathia", "elmsgate"])("writes no fixtures and no floor into %s", (id) => {
    const text = readFileSync(new URL(`../../../scenes/${id}.scene.json`, import.meta.url), "utf8");
    const parsed = SceneDocument.parse(JSON.parse(text));
    expect("fixtures" in parsed.subject).toBe(false);
    expect(serializeScene(parsed)).toBe(text);
    expect(text).not.toMatch(/"fixtures"|"floor"/);
  });

  it("writes greenhollow's fixtures and floors back unchanged, every size filled", () => {
    const text = readFileSync(new URL("../../../scenes/greenhollow.scene.json", import.meta.url), "utf8");
    const parsed = SceneDocument.parse(JSON.parse(text));
    expect(serializeScene(parsed)).toBe(text);
    expect(parsed.subject.fixtures?.length).toBeGreaterThan(0);
    for (const fixture of (JSON.parse(text) as SceneDocumentInput).subject?.fixtures ?? []) {
      expect(fixture, fixture.id).toHaveProperty("width");
      expect(fixture, fixture.id).toHaveProperty("depth");
      expect(fixture, fixture.id).toHaveProperty("height");
    }
  });

  it("keeps a room's floor and writes it back unchanged", () => {
    const parsed = SceneDocument.parse(withFixtures([], "oak"));
    expect(parsed.subject.levels[0]!.rooms[0]!.floor).toBe("oak");
    expect(SceneDocument.parse(JSON.parse(serializeScene(parsed)))).toEqual(parsed);
  });

  it("adds no floor to a room that does not declare one", () => {
    const parsed = SceneDocument.parse(withFixtures([]));
    expect("floor" in parsed.subject.levels[0]!.rooms[0]!).toBe(false);
  });

  it.each(FIXTURE_KINDS)("fills a %s's width, depth and height from its kind", (kind) => {
    const parsed = SceneDocument.parse(withFixtures([{ id: "f", kind, position: [3, 0, 4], material: "oak" }]));
    const fixture = parsed.subject.fixtures![0]!;
    expect({ width: fixture.width, depth: fixture.depth, height: fixture.height }).toEqual(FIXTURE_SIZES[kind]);
    expect(fixture.rotationY).toBe(0);
    expect("finish" in fixture).toBe(false);
  });

  it("keeps the sizes and the finish a fixture states", () => {
    const parsed = SceneDocument.parse(
      withFixtures([
        {
          id: "run",
          kind: "base-units",
          position: [3, 0, 0.42],
          width: 2.4,
          rotationY: 180,
          material: "wall",
          finish: "oak",
        },
      ]),
    );
    expect(parsed.subject.fixtures![0]).toEqual({
      id: "run",
      kind: "base-units",
      position: [3, 0, 0.42],
      rotationY: 180,
      width: 2.4,
      depth: 0.6,
      height: 0.9,
      material: "wall",
      finish: "oak",
    });
  });

  it("writes a fixture's filled sizes back and reads them unchanged", () => {
    const parsed = SceneDocument.parse(
      withFixtures([{ id: "bed", kind: "bed", position: [3, 0, 4], material: "oak" }]),
    );
    const json = serializeScene(parsed);
    expect(json).toMatch(/"width": 1.6,\n\s+"depth": 2.05,\n\s+"height": 0.5/);
    expect(SceneDocument.parse(JSON.parse(json))).toEqual(parsed);
  });

  it("encodes a document with fixtures, as the API's response serializer does", () => {
    const parsed = SceneDocument.parse(
      withFixtures([{ id: "wc", kind: "wc", position: [1, 0, 1], material: "wall" }], "oak"),
    );
    const encoded = safeEncode(SceneDocument, parsed);
    expect(encoded.success).toBe(true);
    expect(encoded.data).toEqual(parsed);
  });

  it.each([0.005, 6.5, 0, -1])("rejects a size of %d m, naming the range", (size) => {
    const result = SceneDocument.safeParse(
      withFixtures([{ id: "wc", kind: "wc", position: [1, 0, 1], depth: size, material: "wall" }]),
    );
    expect(result.success).toBe(false);
    expect(result.error!.issues).toHaveLength(1);
    expect(result.error!.issues[0]!.path).toEqual(["subject", "fixtures", 0, "depth"]);
    expect(result.error!.issues[0]!.message).toBe("fixture size: 0.01 to 6 m");
  });

  it.each([0.01, 6])("accepts a size of %d m", (size) => {
    const fixtures: FixtureInput[] = [
      { id: "rug", kind: "rug", position: [3, 0, 4], width: size, depth: size, height: size, material: "wall" },
    ];
    expect(() => SceneDocument.parse(withFixtures(fixtures))).not.toThrow();
  });

  it("rejects a kind it does not know, and a key a fixture does not have", () => {
    const sofa = SceneDocument.safeParse(
      withFixtures([{ id: "s", kind: "sofa", position: [3, 0, 4], material: "wall" } as never]),
    );
    expect(sofa.success).toBe(false);
    expect(sofa.error!.issues[0]!.path).toEqual(["subject", "fixtures", 0, "kind"]);

    const typo = SceneDocument.safeParse(
      withFixtures([{ id: "b", kind: "bath", position: [3, 0, 4], material: "wall", lenght: 1.7 } as never]),
    );
    expect(typo.success).toBe(false);
  });

  it("turns a footprint the way a mesh is turned: rotationY 90 brings the front from +Z to +X", () => {
    const plan = fixtureFootprint({ position: [2, 0, 3], rotationY: 90, width: 1.2, depth: 0.6 });
    const xs = plan.map(([x]) => x);
    const zs = plan.map(([, z]) => z);
    expect(Math.min(...xs)).toBeCloseTo(1.7);
    expect(Math.max(...xs)).toBeCloseTo(2.3);
    expect(Math.min(...zs)).toBeCloseTo(2.4);
    expect(Math.max(...zs)).toBeCloseTo(3.6);
    const front = fixtureFootprint({ position: [0, 0, 0], rotationY: 90, width: 0, depth: 2 })[2]!;
    expect(front[0]).toBeCloseTo(1);
    expect(front[1]).toBeCloseTo(0);
  });

  it("finds the level a fixture stands on from the height of its underside", () => {
    const ground = Level.parse({ id: "L0", name: "Ground", elevation: 0, height: 2.7 });
    const upper = Level.parse({ id: "L1", name: "Upper", elevation: 2.95, height: 2.6 });
    const at = (y: number) => fixtureLevel([ground, upper], { position: [0, y, 0] })?.id;
    expect(at(0)).toBe("L0");
    expect(at(0.01)).toBe("L0");
    expect(at(1.45)).toBe("L0");
    expect(at(2.95)).toBe("L1");
    expect(at(2.92)).toBe("L1");
    expect(at(2.8)).toBeUndefined();
    expect(at(-0.2)).toBeUndefined();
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
