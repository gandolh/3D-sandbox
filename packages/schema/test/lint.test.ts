import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  estimateScatterInstances,
  type FixtureInput,
  hasErrors,
  type LintFinding,
  lintScene,
  loadScene,
  RULES,
  resolveEntities,
  ScatterField,
  SceneDocument,
  type SceneDocumentInput,
  SceneValidationError,
} from "../src/index.js";
import { baseScene } from "./fixtures.js";

const lint = (input: SceneDocumentInput, options = {}): LintFinding[] => lintScene(SceneDocument.parse(input), options);

const rules = (findings: readonly LintFinding[]): string[] => findings.map((f) => f.rule);

describe("the fixture itself", () => {
  it("passes every rule", () => {
    expect(lint(baseScene())).toEqual([]);
  });
});

describe("unique-ids", () => {
  it("catches a duplicate id across different entity kinds", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.id = "W-01";
    const found = lint(doc);
    expect(rules(found)).toContain("unique-ids");
    expect(found[0]!.message).toMatch(/already used at subject\.levels\[0\]\.walls\[0\]/);
  });
});

describe("unique-ids covers the tiers its comment claims", () => {
  const twoRuns = (secondId: string): SceneDocumentInput => {
    const doc = baseScene();
    const run = (id: string) => ({
      id,
      kind: "pergola" as const,
      path: [
        [0, 0],
        [8, 0],
      ] as [number, number][],
      width: 2.4,
      height: 2.4,
      spacing: 3,
      material: "wall",
    });
    doc.subject = { ...doc.subject, runs: [run("r-01"), run(secondId)] };
    return doc;
  };

  it("makes two runs sharing an id an error", () => {
    const found = lint(twoRuns("r-01")).filter((f) => f.rule === "unique-ids");
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.path).toBe("subject.runs[1]");
    expect(found[0]!.message).toMatch(/already used at subject\.runs\[0\]/);
  });

  it("leaves two differently-named runs alone", () => {
    expect(lint(twoRuns("r-02")).filter((f) => f.rule === "unique-ids")).toEqual([]);
  });

  it("makes two animation tracks sharing an id an error", () => {
    const doc = baseScene();
    doc.animation = {
      duration: 12,
      tracks: [
        {
          id: "t-01",
          target: "solar.minutes",
          keyframes: [
            { at: 0, value: 300 },
            { at: 12, value: 900 },
          ],
        },
        {
          id: "t-01",
          target: "solar.minutes",
          keyframes: [
            { at: 0, value: 900 },
            { at: 12, value: 300 },
          ],
        },
      ],
    } as never;
    const found = lint(doc).filter((f) => f.rule === "unique-ids");
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe("animation.tracks[1]");
  });
});

describe("unique-ids claims rooms and paving", () => {
  const room = (id: string) => ({
    id,
    name: "Bed",
    use: "bed" as const,
    polygon: [
      [0.2, 0.2],
      [2, 0.2],
      [2, 2],
      [0.2, 2],
    ] as [number, number][],
  });
  const paving = (id: string) => ({
    id,
    polygon: [
      [10, 10],
      [14, 10],
      [14, 14],
      [10, 14],
    ] as [number, number][],
    material: "wall",
  });
  const idFindings = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule === "unique-ids");

  it("makes two rooms sharing an id an error", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.rooms = [room("bed"), room("bed")];
    const found = idFindings(doc);
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe("subject.levels[0].rooms[1]");
    expect(found[0]!.message).toMatch(/already used at subject\.levels\[0\]\.rooms\[0\]/);
  });

  it("makes a room sharing a wall's id an error", () => {
    const doc = baseScene();
    const wallId = doc.subject!.levels![0]!.walls![0]!.id;
    doc.subject!.levels![0]!.rooms = [room(wallId)];
    const found = idFindings(doc);
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe("subject.levels[0].rooms[0]");
  });

  it("makes two paving areas sharing an id an error", () => {
    const doc = baseScene();
    doc.context = { ...doc.context, paving: [paving("court"), paving("court")] };
    const found = idFindings(doc);
    expect(found).toHaveLength(1);
    expect(found[0]!.path).toBe("context.paving[1]");
  });
});

describe("unique-ids claims every entity kind there is", () => {
  const reference = JSON.parse(
    readFileSync(fileURLToPath(new URL("../../../scenes/greenhollow.scene.json", import.meta.url)), "utf8"),
  ) as SceneDocumentInput;

  const entities = (doc: unknown): { path: string; target: { id: string } }[] => {
    const out: { path: string; target: { id: string } }[] = [];
    const visit = (value: unknown, path: string): void => {
      if (Array.isArray(value)) {
        value.forEach((v, i) => visit(v, `${path}[${i}]`));
        return;
      }
      if (value === null || typeof value !== "object") return;
      const record = value as Record<string, unknown>;
      if (path !== "" && typeof record.id === "string") out.push({ path, target: record as { id: string } });
      for (const [k, v] of Object.entries(record)) visit(v, path === "" ? k : `${path}.${k}`);
    };
    visit(doc, "");
    return out;
  };

  const all = entities(reference);
  const kinds = [...new Set(all.map((e) => e.path.replace(/\[\d+\]/g, "[]")))];

  it("finds all fourteen kinds in the reference scene", () => {
    expect(kinds).toHaveLength(14);
  });

  it.each(kinds)("reports a duplicate %s", (kind) => {
    const doc = structuredClone(reference);
    const list = entities(doc);
    const victim = list.find((e) => e.path.replace(/\[\d+\]/g, "[]") === kind)!;
    const donor = list.findLast((e) => e.path !== victim.path && !e.path.startsWith(`${victim.path}.`))!;
    victim.target.id = donor.target.id;
    const found = lintScene(SceneDocument.parse(doc)).filter((f) => f.rule === "unique-ids");
    expect(found.map((f) => f.path)).toContain(list.indexOf(victim) < list.indexOf(donor) ? donor.path : victim.path);
  });
});

describe("wall-not-degenerate", () => {
  it("rejects a wall with coincident endpoints", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.end = [0, 0];
    expect(rules(lint(doc))).toContain("wall-not-degenerate");
  });

  it("warns when a wall is thicker than it is long", () => {
    const doc = baseScene();
    const wall = doc.subject!.levels![0]!.walls![0]!;
    wall.end = [0.2, 0];
    wall.thickness = 0.24;
    const found = lint(doc).filter((f) => f.rule === "wall-not-degenerate");
    expect(found[0]!.severity).toBe("warning");
  });
});

describe("opening-fits-wall", () => {
  it("rejects an opening that runs past the end of its wall", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 5.5, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-wall");
    expect(found[0]!.message).toMatch(/ends at 6\.900 m but wall "W-01" is only 6\.000 m/);
  });

  it("enforces the 250 mm structural margin at the wall's start", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 0.18, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-wall");
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toMatch(/180 mm from the start .* below the 250 mm/);
  });

  it("enforces the margin at the wall's end too", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 4.5, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-wall");
    expect(found[0]!.message).toMatch(/100 mm from the end/);
  });

  it("honours a caller-supplied margin", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 0.18, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    expect(lint(doc, { minOpeningEdgeMargin: 0.1 })).toEqual([]);
  });
});

describe("opening-fits-height", () => {
  it("rejects an opening taller than its wall", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 2, width: 1.4, height: 2.2, sill: 0.9 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-height");
    expect(found[0]!.message).toMatch(/reaches 3\.100 m but wall "W-01" is only 2\.700 m/);
  });

  it("measures against a wall's own height override, not the level's", () => {
    const doc = baseScene();
    const wall = doc.subject!.levels![0]!.walls![0]!;
    wall.height = 3.6;
    wall.openings = [{ id: "w-1", kind: "window", offset: 2, width: 1.4, height: 2.2, sill: 0.9 }];
    expect(lint(doc)).toEqual([]);
  });

  it("warns about a door with a sill", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "d-1", kind: "door", offset: 2, width: 1, height: 2.1, sill: 0.3 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-height");
    expect(found[0]!.severity).toBe("warning");
  });
});

describe("openings-do-not-overlap", () => {
  it("rejects two openings sharing wall length and height", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 1, width: 1.4, height: 1.2, sill: 0.9 },
      { id: "w-2", kind: "window", offset: 2, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    expect(rules(lint(doc))).toContain("openings-do-not-overlap");
  });

  it("allows a transom stacked directly above a door", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "d-1", kind: "door", offset: 2, width: 1, height: 2.1, sill: 0 },
      { id: "w-1", kind: "window", offset: 2, width: 1, height: 0.4, sill: 2.15 },
    ];
    expect(lint(doc)).toEqual([]);
  });

  it("allows two openings that touch but do not overlap", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 1, width: 1.4, height: 1.2, sill: 0.9 },
      { id: "w-2", kind: "window", offset: 2.4, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    expect(lint(doc)).toEqual([]);
  });
});

describe("roof-covers-walls", () => {
  it("rejects a roof smaller than the walls beneath it", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.footprint = [
      [2, 2],
      [4, 2],
      [4, 6],
      [2, 6],
    ];
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.message).toMatch(/does not cover the walls of level "L1"/);
  });

  it("ignores a second building on the same level", () => {
    const doc = baseScene();
    const level = doc.subject!.levels![0]!;
    level.walls = [
      ...level.walls!,
      { id: "G-01", start: [20, 0], end: [26, 0], material: "m1" },
      { id: "G-02", start: [26, 0], end: [26, 5], material: "m1" },
      { id: "G-03", start: [26, 5], end: [20, 5], material: "m1" },
      { id: "G-04", start: [20, 5], end: [20, 0], material: "m1" },
    ];
    expect(lint(doc).filter((f) => f.rule === "roof-covers-walls")).toEqual([]);
  });

  it("warns about a roof that sits over no walls at all", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.footprint = [
      [40, 40],
      [44, 40],
      [44, 44],
      [40, 44],
    ];
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/shelters nothing/);
  });

  it("warns when no level's top matches the roof's eave", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.baseElevation = 9;
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/matches no level's top/);
  });

  it("warns when a flat roof carries a pitch", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.kind = "flat";
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found[0]!.message).toMatch(/flat but has a pitch of 32°/);
  });
});

describe("references", () => {
  it("rejects an unknown material", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.material = "nope";
    const found = lint(doc).filter((f) => f.rule === "material-resolves");
    expect(found[0]!.message).toMatch(/wall "W-01" references material "nope"/);
  });

  it("warns about a material nothing uses", () => {
    const doc = baseScene();
    doc.materials.spare = { label: "Spare", source: "procedural", baseColor: "#FFFFFF" };
    const found = lint(doc).filter((f) => f.rule === "materials-are-used");
    expect(found[0]!.severity).toBe("warning");
  });

  it("skips asset checks when no manifest is supplied", () => {
    const doc = baseScene();
    doc.subject!.placements = [{ id: "p-1", asset: "does/not/exist", position: [0, 0, 0] }];
    expect(lint(doc)).toEqual([]);
  });

  it("rejects an unknown asset once a manifest exists", () => {
    const doc = baseScene();
    doc.subject!.placements = [{ id: "p-1", asset: "does/not/exist", position: [0, 0, 0] }];
    const found = lint(doc, { knownAssets: new Set(["polyhaven/oak_tree_01"]) });
    expect(rules(found)).toContain("asset-resolves");
  });
});

describe("material-slug-resolves", () => {
  const textured = (slug: string): SceneDocumentInput => {
    const doc = baseScene();
    doc.materials.wall = { label: "Wall", source: "ambientcg", slug, baseColor: "#C9C3B6" };
    return doc;
  };
  const known = new Set(["ambientcg/Concrete034"]);

  it("skips material checks when no list is supplied", () => {
    expect(lint(textured("NotARealSlug001"))).toEqual([]);
  });

  it("accepts a slug on the list", () => {
    expect(lint(textured("Concrete034"), { knownMaterials: known })).toEqual([]);
  });

  it("rejects an unknown slug once a list exists, naming the material", () => {
    const found = lint(textured("NotARealSlug001"), { knownMaterials: known });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      rule: "material-slug-resolves",
      severity: "error",
      path: "materials.wall",
    });
    expect(found[0]!.message).toContain("ambientcg/NotARealSlug001");
  });

  it("matches source and slug together, not the slug alone", () => {
    const found = lint(textured("Concrete034"), { knownMaterials: new Set(["polyhaven/Concrete034"]) });
    expect(rules(found)).toContain("material-slug-resolves");
  });

  it("exempts procedural materials, which have no slug", () => {
    expect(lint(baseScene(), { knownMaterials: new Set() })).toEqual([]);
  });
});

describe("scatter-density-is-sane", () => {
  const withForest = (density: number): SceneDocumentInput => {
    const doc = baseScene();
    doc.context = {
      scatter: [
        {
          id: "forest",
          assets: ["polyhaven/oak_tree_01"],
          area: [
            [-50, -50],
            [50, -50],
            [50, 50],
            [-50, 50],
          ],
          density,
        },
      ],
    };
    return doc;
  };

  it("accepts a forest inside the budget", () => {
    expect(lint(withForest(2))).toEqual([]);
  });

  it("warns when instances would break the path tracer's BVH build", () => {
    const found = lint(withForest(60)).filter((f) => f.rule === "scatter-density-is-sane");
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/6,000 instances/);
  });

  it("subtracts excluded regions from the instance estimate", () => {
    const doc = withForest(60);
    doc.context!.scatter![0]!.exclude = [
      [
        [-50, -50],
        [50, -50],
        [50, 45],
        [-50, 45],
      ],
    ];
    expect(lint(doc)).toEqual([]);
  });
});

describe("loadScene", () => {
  it("throws on an error finding and names every one", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.material = "nope";
    expect(() => loadScene(doc)).toThrow(SceneValidationError);
    try {
      loadScene(doc);
    } catch (error) {
      expect((error as SceneValidationError).findings.length).toBeGreaterThan(0);
      expect((error as Error).message).toMatch(/Scene "fixture" has \d+ error/);
    }
  });

  it("returns warnings without throwing", () => {
    const doc = baseScene();
    doc.materials.spare = { label: "Spare", source: "procedural", baseColor: "#FFFFFF" };
    const { findings } = loadScene(doc);
    expect(hasErrors(findings)).toBe(false);
    expect(findings).toHaveLength(1);
  });
});

describe("entity resolution", () => {
  it("names the chain of ids enclosing a finding, outermost first", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 0.1, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    const found = lint(doc).filter((f) => f.rule === "opening-fits-wall");
    expect(found[0]!.entities).toEqual(["L1", "W-01", "w-1"]);
  });

  it("lets a wall claim findings raised against its openings", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 0.1, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    const forWall = lint(doc).filter((f) => f.entities.includes("W-01"));
    expect(forWall.length).toBeGreaterThan(0);
  });

  it("resolves a roof to its own id", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.baseElevation = 9;
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found[0]!.entities).toEqual(["R-01"]);
  });

  it("survives a path that points at nothing", () => {
    const doc = SceneDocument.parse(baseScene());
    expect(resolveEntities(doc, "subject.levels[99].walls[4]")).toEqual([]);
  });

  it("does not repeat an id that appears twice in the chain", () => {
    const doc = SceneDocument.parse(baseScene());
    expect(resolveEntities(doc, "subject.levels[0]")).toEqual(["L1"]);
  });
});

describe("loadScene presents one error type", () => {
  it("wraps a shape failure as findings, not a ZodError", () => {
    expect(() => loadScene({ hello: 1 })).toThrow(SceneValidationError);
    try {
      loadScene({ hello: 1 });
    } catch (error) {
      const findings = (error as SceneValidationError).findings;
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.every((f) => f.rule === "schema")).toBe(true);
      expect(findings.every((f) => f.severity === "error")).toBe(true);
    }
  });

  it("names the offending path", () => {
    const doc = baseScene();
    doc.site.latitude = 200;
    try {
      loadScene(doc);
    } catch (error) {
      const findings = (error as SceneValidationError).findings;
      expect(findings.some((f) => f.path.includes("latitude"))).toBe(true);
    }
  });

  it("reports a root-level failure as <root>", () => {
    try {
      loadScene("not an object");
    } catch (error) {
      expect((error as SceneValidationError).findings[0]!.path).toBe("<root>");
    }
  });
});

describe("estimateScatterInstances", () => {
  const field = (density: number, exclude: number[][][] = []) =>
    ScatterField.parse({
      id: "f",
      assets: ["a"],
      area: [
        [-50, -50],
        [50, -50],
        [50, 50],
        [-50, 50],
      ],
      density,
      exclude,
    });

  it("is net area over 100, times density", () => {
    const { net, instances } = estimateScatterInstances(field(2));
    expect(net).toBeCloseTo(10_000);
    expect(instances).toBe(200);
  });

  it("subtracts exclusions", () => {
    const clearing = [
      [
        [-20, -20],
        [20, -20],
        [20, 20],
        [-20, 20],
      ],
    ];
    const { net, instances } = estimateScatterInstances(field(2, clearing));
    expect(net).toBeCloseTo(8_400);
    expect(instances).toBe(168);
  });

  it("matches the reference scene's 284 trees", () => {
    const forest = ScatterField.parse({
      id: "forest",
      assets: ["a"],
      area: [
        [-60, -60],
        [60, -60],
        [60, 60],
        [-60, 60],
      ],
      density: 2.1,
      exclude: [
        [
          [-14, -16],
          [14, -16],
          [14, 16],
          [-14, 16],
        ],
      ],
    });
    expect(estimateScatterInstances(forest).instances).toBe(284);
  });
});

describe("roof-covers-walls, the overhang direction", () => {
  const roofOver = (inset: number): LintFinding[] => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.footprint = [
      [-inset, -inset],
      [6 + inset, -inset],
      [6 + inset, 8 + inset],
      [-inset, 8 + inset],
    ];
    doc.subject!.roofs![0]!.overhang = 0.4;
    return lint(doc).filter((f) => f.rule === "roof-covers-walls");
  };

  it("accepts a roof that oversails by its declared overhang", () => {
    expect(roofOver(0.4)).toEqual([]);
    expect(roofOver(0.6)).toEqual([]);
  });

  it("rejects a roof that only just covers the walls", () => {
    const found = roofOver(0);
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.message).toMatch(/by its declared 0\.4 m overhang/);
  });

  it("rejects a roof that falls short of its declared eave", () => {
    expect(roofOver(0.2)).toHaveLength(1);
  });

  it("does not fail a footprint that misses by float noise", () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.footprint = [
      [0 - 0.4, 0 - 0.4],
      [6 + 0.4 - Number.EPSILON * 8, -0.4],
      [6 + 0.4 - Number.EPSILON * 8, 8 + 0.4],
      [-0.4, 8 + 0.4],
    ];
    doc.subject!.roofs![0]!.overhang = 0.4;
    expect(lint(doc).filter((f) => f.rule === "roof-covers-walls")).toEqual([]);
  });
});

describe("rooms-are-habitable", () => {
  const withRooms = (...rooms: unknown[]): SceneDocumentInput => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 2, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    doc.subject!.levels![0]!.rooms = rooms as never;
    return doc;
  };

  const box = (id: string, use: string, x1: number, z1: number, x2: number, z2: number) => ({
    id,
    name: id,
    use,
    polygon: [
      [x1, z1],
      [x1, z2],
      [x2, z2],
      [x2, z1],
    ],
  });

  const found = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule === "rooms-are-habitable");

  it("accepts a room inside the walls, with its window", () => {
    expect(found(withRooms(box("r-1", "living", 0.2, 0.2, 5.8, 7.8)))).toEqual([]);
  });

  it("rejects a room that extends outside the walls", () => {
    const f = found(withRooms(box("r-1", "living", 0.2, 0.2, 9, 7.8)));
    expect(f.map((x) => x.message)).toEqual([expect.stringMatching(/extends outside the walls/) as unknown as string]);
    expect(f[0]!.severity).toBe("error");
  });

  it("rejects two rooms that overlap", () => {
    const f = found(withRooms(box("r-1", "living", 0.2, 0.2, 4, 7.8), box("r-2", "bed", 3, 0.2, 5.8, 7.8)));
    const overlap = f.filter((x) => x.message.includes("overlap"));
    expect(overlap).toHaveLength(1);
    expect(overlap[0]!.severity).toBe("error");
  });

  it("does not call two interlocking L-shapes an overlap", () => {
    const L = (id: string, use: string, flip: boolean) => ({
      id,
      name: id,
      use,
      polygon: flip
        ? [
            [3, 0.2],
            [3, 7.8],
            [5.8, 7.8],
            [5.8, 4],
            [4, 4],
            [4, 0.2],
          ]
        : [
            [0.2, 0.2],
            [0.2, 4],
            [4, 4],
            [4, 7.8],
            [2.9, 7.8],
            [2.9, 0.2],
          ],
    });
    expect(found(withRooms(L("r-1", "store", false), L("r-2", "store", true)))).toEqual([]);
  });

  it("warns about a habitable room with no window", () => {
    const f = found(withRooms(box("r-1", "bed", 0.2, 5, 5.8, 7.8)));
    expect(f).toHaveLength(1);
    expect(f[0]!.severity).toBe("warning");
    expect(f[0]!.message).toMatch(/no window/);
  });

  it("does not ask a bathroom or a store for daylight", () => {
    expect(found(withRooms(box("r-1", "bath", 0.2, 5, 3, 7.8)))).toEqual([]);
    expect(found(withRooms(box("r-2", "store", 0.2, 5, 3, 7.8)))).toEqual([]);
  });

  it("warns about a room too small to be what it is called", () => {
    const f = found(withRooms(box("r-1", "bed", 2.0, 0.2, 3.4, 1.6)));
    expect(f.map((x) => x.message)).toEqual([
      expect.stringMatching(/below the 6.5 m² a bed needs to be one/) as unknown as string,
    ]);
  });
});

const withRun = (over: Record<string, unknown>): SceneDocumentInput => {
  const doc = baseScene();
  doc.subject = {
    ...doc.subject,
    runs: [
      {
        id: "r-01",
        kind: "pergola",
        path: [
          [0, 0],
          [8, 0],
        ],
        width: 2.4,
        height: 2.4,
        spacing: 3,
        material: "wall",
        ...over,
      } as never,
    ],
  };
  return doc;
};

const runFindings = (over: Record<string, unknown>) =>
  lint(withRun(over)).filter((f) => f.rule === "run-is-well-formed");

describe("run-is-well-formed", () => {
  it("rejects a repeated point", () => {
    const found = runFindings({
      path: [
        [0, 0],
        [0, 0],
        [8, 0],
      ],
    });
    expect(found.map((f) => f.severity)).toContain("error");
    expect(found[0]!.message).toMatch(/repeats the same point/);
  });

  it("warns when a run is narrower than its own two rows of posts", () => {
    const found = runFindings({ width: 0.05 });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/narrower than its own posts/);
  });

  it("does not fire that check on a fence, which stands on one row", () => {
    expect(runFindings({ kind: "fence", width: 0.05 })).toHaveLength(0);
    expect(runFindings({ kind: "hedge", width: 0.05 })).toHaveLength(0);
  });

  it("warns when the post spacing exceeds the whole path", () => {
    const found = runFindings({ spacing: 40 });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/posts only at its ends/);
  });

  it("warns about a pergola you cannot walk under", () => {
    const found = runFindings({ height: 1.6 });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/cannot walk under/);
  });

  it("warns about a climber on something that cannot carry one", () => {
    const found = runFindings({ kind: "fence", climber: "wall" });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/only a pergola carries one/);
  });
});

describe("run-is-well-formed, a veranda", () => {
  const veranda = (over: Record<string, unknown> = {}) => runFindings({ kind: "veranda", width: 0.18, ...over });

  it("accepts one row of 180 mm posts", () => {
    expect(veranda()).toEqual([]);
  });

  it.each([0.08, 0.5])("accepts a post %f m square, at the edge of the range", (width) => {
    expect(veranda({ width })).toEqual([]);
  });

  it.each([0.05, 0.6])("rejects a post %f m square", (width) => {
    const found = veranda({ width });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.message).toMatch(/a veranda post is 0\.08 m to 0\.5 m across/);
  });

  it("still warns about a spacing longer than the whole path", () => {
    const found = veranda({ spacing: 40 });
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toMatch(/posts only at its ends/);
  });

  it("warns about a climber, which only a pergola carries", () => {
    expect(veranda({ climber: "wall" })[0]!.message).toMatch(/only a pergola carries one/);
  });
});

describe("roof-covers-walls, a shed roof", () => {
  const PITCH = 20;
  const eaveBelow = (span: number, pitch = PITCH) => 2.7 - span * Math.tan((pitch * Math.PI) / 180);

  const withShed = (over: Record<string, unknown> = {}): SceneDocumentInput => {
    const doc = baseScene();
    doc.subject!.levels![0]!.slabs = [
      {
        id: "porch",
        polygon: [
          [0, 8],
          [6, 8],
          [6, 10],
          [0, 10],
        ],
        thickness: 0.2,
        material: "wall",
      },
    ];
    doc.subject!.roofs!.push({
      id: "R-02",
      kind: "shed",
      footprint: [
        [-0.2, 8],
        [6.2, 8],
        [6.2, 10.5],
        [-0.2, 10.5],
      ],
      baseElevation: eaveBelow(2.5),
      pitch: PITCH,
      overhang: 0,
      fall: 180,
      material: "roof",
      ...over,
    } as never);
    return doc;
  };

  const shedFindings = (over: Record<string, unknown> = {}) =>
    lint(withShed(over)).filter((f) => f.rule === "roof-covers-walls");

  it("accepts a lean-to hung on the wall plate over a porch slab", () => {
    expect(shedFindings()).toEqual([]);
  });

  it("finds its level by the high edge, not by the low eave", () => {
    const found = shedFindings({ baseElevation: 2.7 });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/meets the wall at 3\.61 m under its high edge, which matches no level's top/);
  });

  it("takes the rise across the footprint in the direction it falls", () => {
    const east = {
      footprint: [
        [6, -0.2],
        [8.5, -0.2],
        [8.5, 8.2],
        [6, 8.2],
      ],
      fall: 90,
    };
    const doc = withShed(east);
    doc.subject!.levels![0]!.slabs![0]!.polygon = [
      [6, 0],
      [8, 0],
      [8, 8],
      [6, 8],
    ];
    expect(lint(doc).filter((f) => f.rule === "roof-covers-walls")).toEqual([]);

    const north = lint(withShed({ ...east, fall: 0 })).filter((f) => f.rule === "roof-covers-walls");
    expect(north[0]!.message).toMatch(/matches no level's top/);
  });

  it("requires a fall", () => {
    const found = shedFindings({ fall: undefined });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.message).toMatch(/shed roof "R-02" has no fall/);
  });

  it.each([45, 100, 180.5])("rejects a fall of %f°, which is not a multiple of 90", (fall) => {
    const found = shedFindings({ fall });
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("error");
    expect(found[0]!.message).toMatch(/a fall is a multiple of 90°/);
  });

  it.each([-180, 540])("accepts a fall of %f°, the same bearing as 180", (fall) => {
    expect(shedFindings({ fall })).toEqual([]);
  });

  it("warns that a fall on any other kind of roof is ignored", () => {
    const doc = baseScene();
    (doc.subject!.roofs![0] as Record<string, unknown>).fall = 90;
    const found = lint(doc).filter((f) => f.rule === "roof-covers-walls");
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe("warning");
    expect(found[0]!.message).toMatch(/is gable but has a fall of 90° — the fall is ignored/);
  });

  it("holds a shed over the walls to its overhang, as a flat roof is held", () => {
    const over = (inset: number) => {
      const doc = baseScene();
      doc.subject!.roofs![0] = {
        id: "R-01",
        kind: "shed",
        footprint: [
          [-inset, -inset],
          [6 + inset, -inset],
          [6 + inset, 8 + inset],
          [-inset, 8 + inset],
        ],
        baseElevation: eaveBelow(8 + 2 * inset, 5),
        pitch: 5,
        overhang: 0.4,
        fall: 0,
        material: "roof",
      };
      return lint(doc).filter((f) => f.rule === "roof-covers-walls");
    };
    expect(over(0.4)).toEqual([]);
    const short = over(0);
    expect(short).toHaveLength(1);
    expect(short[0]!.severity).toBe("error");
    expect(short[0]!.message).toMatch(/does not cover the walls of level "L1" by its declared 0\.4 m overhang/);
  });
});

describe("polygons-have-area", () => {
  it("catches a slab polygon with three collinear points", () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.slabs = [
      {
        id: "slab-flat",
        polygon: [
          [0, 0],
          [4, 0],
          [8, 0],
        ],
        thickness: 0.2,
        material: "wall",
      },
    ];
    expect(rules(lint(doc))).toContain("polygons-have-area");
  });
});

describe("shot-camera-is-valid", () => {
  it("catches a camera looking at its own position", () => {
    const doc = baseScene();
    doc.shots = [
      {
        id: "s-01",
        name: "Nowhere",
        camera: { position: [3, 2, 3], target: [3, 2, 3], focalLength: 35 },
      },
    ];
    expect(rules(lint(doc))).toContain("shot-camera-is-valid");
  });
});

const fitted = (fixtures: FixtureInput[], rooms?: unknown[]): SceneDocumentInput => {
  const doc = baseScene();
  doc.materials = { ...doc.materials, oak: { label: "Oak", source: "procedural", baseColor: "#A8784A" } };
  doc.subject!.levels![0]!.rooms = (rooms ?? [
    {
      id: "kitchen",
      name: "Kitchen",
      use: "kitchen",
      floor: "oak",
      polygon: [
        [0.12, 0.12],
        [5.88, 0.12],
        [5.88, 3],
        [2, 3],
        [2, 7.88],
        [0.12, 7.88],
      ],
    },
  ]) as never;
  doc.subject = { ...doc.subject, fixtures };
  return doc;
};

const fixtureFindings = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule.startsWith("fixture-"));

describe("fixture-in-a-room", () => {
  const found = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule === "fixture-in-a-room");

  it("accepts a run of units flush to two walls, a runner down the L's leg and a bed turned 30 degrees", () => {
    const doc = fitted([
      { id: "run", kind: "base-units", position: [1.32, 0, 0.42], width: 2.4, material: "wall", finish: "oak" },
      { id: "high", kind: "wall-units", position: [1.32, 1.45, 0.295], width: 2.4, material: "wall" },
      {
        id: "runner",
        kind: "rug",
        position: [1.06, 0.01, 5.4],
        width: 2.6,
        depth: 0.8,
        rotationY: 90,
        material: "oak",
      },
      { id: "bed", kind: "bed", position: [3.6, 0.01, 1.6], width: 0.9, depth: 1.2, rotationY: 30, material: "oak" },
    ]);
    expect(fixtureFindings(doc)).toEqual([]);
  });

  it("warns about a rug laid across the L's inner corner, though its four corners are in the room", () => {
    const doc = fitted([
      { id: "rug", kind: "rug", position: [3, 0.01, 3.75], width: 5.41, depth: 0.2, rotationY: 56.31, material: "oak" },
    ]);
    const f = found(doc);
    expect(f).toHaveLength(1);
    expect(f[0]!.severity).toBe("warning");
    expect(f[0]!.path).toBe("subject.fixtures[0]");
    expect(f[0]!.entities).toEqual(["rug"]);
    expect(f[0]!.message).toBe(
      'rug "rug" is not inside any room on level "L1" — a fixture is fitted to a room, so its footprint stays within one',
    );
  });

  it("warns about a fixture standing where no room is", () => {
    expect(found(fitted([{ id: "w", kind: "wardrobe", position: [4, 0, 6], material: "wall" }]))).toHaveLength(1);
  });

  it("says so when the level it stands on has no rooms", () => {
    const f = found(fitted([{ id: "w", kind: "wardrobe", position: [1, 0, 1], material: "wall" }], []));
    expect(f[0]!.message).toBe('wardrobe "w" stands on level "L1", which has no rooms — a fixture is fitted to a room');
  });

  it("says so when it stands on no level", () => {
    const f = found(fitted([{ id: "w", kind: "wc", position: [1, -1, 1], material: "wall" }]));
    expect(f[0]!.message).toBe(
      'wc "w" stands at y = -1.00 m, on no level — a fixture is fitted to a room on the level it stands on',
    );
  });
});

describe("fixture-clear-of-walls", () => {
  const found = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule === "fixture-clear-of-walls");

  it("warns about a wardrobe pushed into a wall, naming the wall and the overlap", () => {
    const f = found(fitted([{ id: "w", kind: "wardrobe", position: [1.06, 0, 7.7], rotationY: 90, material: "wall" }]));
    expect(f.map((x) => x.message)).toEqual([
      'wardrobe "w" overlaps wall "W-03" by 0.14 m² in plan — a fitted fixture stands against a wall, not in it',
    ]);
    expect(f[0]!.severity).toBe("warning");
  });

  it("ignores a fixture hung above a low wall, and warns about one beside it", () => {
    const low = (y: number) => {
      const doc = fitted([{ id: "high", kind: "wall-units", position: [3, y, 0.1], material: "wall" }]);
      doc.subject!.levels![0]!.walls![0]!.height = 0.9;
      return doc;
    };
    expect(found(low(1.45))).toEqual([]);
    expect(found(low(0.5))).toHaveLength(1);
  });
});

describe("fixture-finish-is-drawn", () => {
  const found = (doc: SceneDocumentInput) => lint(doc).filter((f) => f.rule === "fixture-finish-is-drawn");

  it("warns about a finish on a kind drawn in one material", () => {
    const f = found(fitted([{ id: "w", kind: "wc", position: [1, 0, 1], material: "wall", finish: "oak" }]));
    expect(f).toHaveLength(1);
    expect(f[0]!.path).toBe("subject.fixtures[0].finish");
    expect(f[0]!.message).toBe('wc "w" has a finish, but a wc is drawn in one material — it will not be used');
  });

  it.each(["base-units", "bed", "shower", "basin"] as const)("takes a finish on a %s", (kind) => {
    expect(found(fitted([{ id: "f", kind, position: [1, 0, 1], material: "wall", finish: "oak" }]))).toEqual([]);
  });
});

describe("floors and fixtures name materials that exist", () => {
  it("rejects a floor naming no material", () => {
    const doc = fitted([]);
    (doc.subject!.levels![0]!.rooms![0] as { floor: string }).floor = "nope";
    const f = lint(doc).filter((x) => x.rule === "material-resolves");
    expect(f.map((x) => [x.path, x.message])).toEqual([
      [
        "subject.levels[0].rooms[0]",
        'floor of room "Kitchen" references material "nope", which is not in the document\'s materials table',
      ],
    ]);
  });

  it("rejects a fixture's material or finish naming no material", () => {
    const doc = fitted([{ id: "run", kind: "base-units", position: [1, 0, 1], material: "nope", finish: "gone" }]);
    const f = lint(doc).filter((x) => x.rule === "material-resolves");
    expect(f.map((x) => x.path)).toEqual(["subject.fixtures[0]", "subject.fixtures[0].finish"]);
    expect(hasErrors(f)).toBe(true);
  });

  it("counts a material used only by a floor or a finish as used", () => {
    const doc = fitted([
      { id: "run", kind: "base-units", position: [1.32, 0, 0.42], material: "wall", finish: "tile" },
    ]);
    doc.materials.tile = { label: "Tile", source: "procedural", baseColor: "#B5A48E" };
    expect(lint(doc).filter((x) => x.rule === "materials-are-used")).toEqual([]);
  });

  it("claims a fixture's id like any other entity's", () => {
    const doc = fitted([{ id: "W-01", kind: "rug", position: [1, 0.01, 1], material: "oak" }]);
    expect(
      lint(doc)
        .filter((x) => x.rule === "unique-ids")
        .map((x) => x.path),
    ).toEqual(["subject.fixtures[0]"]);
  });
});

const FIRES: Record<string, () => LintFinding[]> = {
  "unique-ids": () => lint(withRun({ id: "W-01" })),
  "wall-not-degenerate": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.end = [0, 0];
    return lint(doc);
  },
  "opening-fits-wall": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 5.5, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    return lint(doc);
  },
  "opening-fits-height": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 1, width: 1.4, height: 2.4, sill: 0.9 },
    ];
    return lint(doc);
  },
  "openings-do-not-overlap": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.openings = [
      { id: "w-1", kind: "window", offset: 1, width: 1.4, height: 1.2, sill: 0.9 },
      { id: "w-2", kind: "window", offset: 1.8, width: 1.4, height: 1.2, sill: 0.9 },
    ];
    return lint(doc);
  },
  "roof-covers-walls": () => {
    const doc = baseScene();
    doc.subject!.roofs![0]!.footprint = [
      [2, 2],
      [4, 2],
      [4, 4],
      [2, 4],
    ];
    return lint(doc);
  },
  "run-is-well-formed": () => lint(withRun({ height: 1.6 })),
  "rooms-are-habitable": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.rooms = [
      {
        id: "r-1",
        name: "Outside",
        use: "living",
        polygon: [
          [0.2, 0.2],
          [0.2, 7.8],
          [9, 7.8],
          [9, 0.2],
        ],
      },
    ] as never;
    return lint(doc);
  },
  "polygons-have-area": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.slabs = [
      {
        id: "slab-flat",
        polygon: [
          [0, 0],
          [4, 0],
          [8, 0],
        ],
        thickness: 0.2,
        material: "wall",
      },
    ];
    return lint(doc);
  },
  "material-resolves": () => {
    const doc = baseScene();
    doc.subject!.levels![0]!.walls![0]!.material = "no-such-material";
    return lint(doc);
  },
  "asset-resolves": () => {
    const doc = baseScene();
    doc.subject = {
      ...doc.subject,
      placements: [{ id: "p-01", asset: "polyhaven/not_a_real_slug", position: [1, 0, 1], rotationY: 0 }],
    };
    return lint(doc, { knownAssets: new Set(["polyhaven/ArmChair_01"]) });
  },
  "material-slug-resolves": () => {
    const doc = baseScene();
    doc.materials.wall = {
      label: "Wall",
      source: "polyhaven",
      slug: "not_a_real_slug",
      baseColor: "#C9C3B6",
    };
    return lint(doc, { knownMaterials: new Set(["polyhaven/clay_plaster"]) });
  },
  "scatter-density-is-sane": () => {
    const doc = baseScene();
    doc.context = {
      ...doc.context,
      scatter: [
        {
          id: "forest",
          assets: ["polyhaven/tree_small_02"],
          area: [
            [0, 0],
            [0, 100],
            [100, 100],
            [100, 0],
          ],
          density: 60,
        } as never,
      ],
    };
    return lint(doc);
  },
  "shot-camera-is-valid": () => {
    const doc = baseScene();
    doc.shots = [
      {
        id: "s-01",
        name: "Nowhere",
        camera: { position: [3, 2, 3], target: [3, 2, 3], focalLength: 35 },
      },
    ];
    return lint(doc);
  },
  "materials-are-used": () => {
    const doc = baseScene();
    doc.materials = {
      ...doc.materials,
      spare: { label: "Spare", source: "procedural", baseColor: "#123456" },
    };
    return lint(doc);
  },
  "fixture-in-a-room": () => lint(fitted([{ id: "w", kind: "wardrobe", position: [4, 0, 6], material: "wall" }])),
  "fixture-clear-of-walls": () =>
    lint(fitted([{ id: "w", kind: "wardrobe", position: [1.06, 0, 7.7], rotationY: 90, material: "wall" }])),
  "fixture-finish-is-drawn": () =>
    lint(fitted([{ id: "w", kind: "wc", position: [1, 0, 1], material: "wall", finish: "oak" }])),
};

describe("every registered rule is armed", () => {
  it.each(RULES.map((r) => r.name))("%s has a document that trips it", (name) => {
    const build = FIRES[name];
    expect(build, `no firing document for "${name}" — add one to FIRES`).toBeDefined();
    expect(rules(build!())).toContain(name);
  });

  it("has no firing document for a rule that no longer exists", () => {
    const registered = new Set(RULES.map((r) => r.name));
    expect(Object.keys(FIRES).filter((name) => !registered.has(name))).toEqual([]);
  });
});
