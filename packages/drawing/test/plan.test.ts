import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  area,
  doorOpening,
  rect,
  SceneDocument,
  type SceneDocumentInput,
  type Wall,
  type WallSpec,
  wallEnds,
  wallOutline,
  wallPoint,
  wallsFromFootprint,
  withOpenings,
} from "@solstice/schema";
import { describe, expect, it } from "vitest";
import { wallCorners } from "../src/geometry.js";
import { wallSolids } from "../src/linework.js";
import { labelPoint, planSvg } from "../src/plan.js";
import { WEIGHT } from "../src/style.js";

const scene = (id: string): SceneDocument =>
  SceneDocument.parse(
    JSON.parse(readFileSync(fileURLToPath(new URL(`../../../scenes/${id}.scene.json`, import.meta.url)), "utf8")),
  );

const greenhollow = scene("greenhollow");
const svg = planSvg(greenhollow);

const houseWalls = greenhollow.subject.levels[0]!.walls.filter((w) => /^(W-|P-)/.test(w.id));
const doors = houseWalls.flatMap((w) => w.openings.filter((o) => o.kind === "door"));
const windows = houseWalls.flatMap((w) => w.openings.filter((o) => o.kind === "window"));

describe("the plan is a drawing", () => {
  it("is an SVG with a real paper size", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toMatch(/width="\d+(\.\d+)?mm" height="\d+(\.\d+)?mm"/);
  });

  it("draws one swing arc per door", () => {
    const arcs = svg.match(/ A\d/g) ?? [];
    expect(doors.length).toBeGreaterThan(5);
    expect(arcs).toHaveLength(doors.length);
  });

  it("draws glazing in every window the plane cuts, and only those", () => {
    const cut = windows.filter((w) => w.sill < 1.2 && w.sill + w.height > 1.2);
    expect(cut.length).toBeGreaterThan(5);
    expect(cut.length).toBeLessThan(windows.length);
    expect(svg.match(/stroke="#7f9bb0"/g) ?? []).toHaveLength(cut.length);
  });

  it("labels every room with its name and area", () => {
    for (const room of greenhollow.subject.levels[0]!.rooms) {
      expect(svg, room.name).toContain(room.name.toUpperCase());
    }
    expect(svg.match(/m²/g) ?? []).toHaveLength(greenhollow.subject.levels[0]!.rooms.length);
  });

  it("keeps a label at the bounding-box centre when that is inside the room", () => {
    expect(
      labelPoint([
        [0, 0],
        [4, 0],
        [4, 2],
        [0, 2],
      ]),
    ).toEqual([2, 1]);
  });

  it("moves the label of an L-shaped room into the room", () => {
    const [x, z] = labelPoint([
      [0, 0],
      [4, 0],
      [4, 1],
      [1, 1],
      [1, 4],
      [0, 4],
    ]);
    const inLeg = (x >= 0 && x <= 4 && z >= 0 && z <= 1) || (x >= 0 && x <= 1 && z >= 0 && z <= 4);
    expect(inLeg).toBe(true);
  });

  it("fills the cut walls with poché", () => {
    expect(svg).toContain('fill="#b8b4ad"');
  });

  it("keeps the line-weight hierarchy, heaviest for what is cut", () => {
    expect(WEIGHT.cut).toBeGreaterThan(WEIGHT.seen);
    expect(WEIGHT.seen).toBeGreaterThan(WEIGHT.symbol);
    expect(WEIGHT.symbol).toBeGreaterThan(WEIGHT.fine);
    expect(WEIGHT.cut / WEIGHT.fine).toBeGreaterThanOrEqual(2);
  });

  it("quotes overall dimensions in millimetres, the porch's posts included", () => {
    expect(svg).toContain(">15230<");
    expect(svg).toContain(">12300<");
  });

  it("carries a scale bar and names its scale", () => {
    expect(svg).toContain("5 m");
    expect(svg).toContain("1:100");
  });
});

describe("the plan is a section, not a top view", () => {
  const cutAt = (cut: number) => planSvg(greenhollow, { cut });

  it("opens a wall where the plane passes through a door", () => {
    expect((cutAt(1.2).match(/ A\d/g) ?? []).length).toBe(doors.length);
  });

  it("draws a door below the cut as a threshold, with no swing", () => {
    const high = cutAt(2.5);
    expect(high.match(/ A\d/g) ?? []).toHaveLength(0);
    expect(high).toContain("stroke-dasharray");
  });
});

describe("a window above the cut plane", () => {
  const wallId = houseWalls.find((w) => w.openings.some((o) => o.kind === "window"))!.id;
  const withOpenings = (openings: object[]): string => {
    const doc = JSON.parse(JSON.stringify(greenhollow)) as SceneDocumentInput;
    const wall = doc.subject!.levels![0]!.walls!.find((w) => w.id === wallId)!;
    wall.openings = openings as typeof wall.openings;
    return planSvg(SceneDocument.parse(doc));
  };
  const count = (text: string, pattern: RegExp): number => (text.match(pattern) ?? []).length;
  const POCHE = /fill="#b8b4ad"/g;
  const GLAZING = /stroke="#7f9bb0"/g;
  const DASHED = /stroke-dasharray="1.4 1"/g;

  const bare = withOpenings([]);
  const clerestory = withOpenings([{ id: "cl-1", kind: "window", offset: 0.6, width: 1.2, height: 0.6, sill: 1.8 }]);
  const ordinary = withOpenings([{ id: "w-1", kind: "window", offset: 0.6, width: 1.2, height: 1.4, sill: 0.9 }]);

  it("leaves the poché unbroken", () => {
    expect(count(clerestory, POCHE)).toBe(count(bare, POCHE));
  });

  it("draws no glazing across the solid wall", () => {
    expect(count(clerestory, GLAZING)).toBe(count(bare, GLAZING));
  });

  it("is drawn dashed, as an overhead element", () => {
    expect(count(clerestory, DASHED)).toBe(count(bare, DASHED) + 1);
  });

  it("still draws a window the plane does cut, glazed and through a hole", () => {
    expect(count(ordinary, GLAZING)).toBe(count(bare, GLAZING) + 1);
    expect(count(ordinary, POCHE)).toBe(count(bare, POCHE) + 1);
    expect(count(ordinary, DASHED)).toBe(count(bare, DASHED));
  });
});

describe("the north point", () => {
  it("turns with the site's own rotation", () => {
    expect(greenhollow.site.northOffset).toBe(40);
    expect(svg).toContain("rotate(-40)");
  });

  it("points up when the plot is square to the compass", () => {
    const square = planSvg(
      SceneDocument.parse({
        ...(JSON.parse(JSON.stringify(greenhollow)) as SceneDocumentInput),
        site: { ...greenhollow.site, northOffset: 0 },
      }),
    );
    expect(square).toContain("rotate(0)");
  });
});

describe("which building the plan is of", () => {
  it("draws the house, not the plot", () => {
    const width = Number(/width="([\d.]+)mm"/.exec(svg)![1]);
    expect(width).toBeGreaterThan(150);
    expect(width).toBeLessThan(250);
  });

  it("includes the partitions, which touch no external corner", () => {
    const partitions = houseWalls.filter((w) => w.id.startsWith("P-"));
    expect(partitions.length).toBeGreaterThan(5);
    const internalDoors = partitions.flatMap((w) => w.openings.filter((o) => o.kind === "door"));
    expect((svg.match(/ A\d/g) ?? []).length).toBeGreaterThan(internalDoors.length);
  });
});

describe("which way the sheet faces", () => {
  const box = (): string => {
    const doc = JSON.parse(JSON.stringify(greenhollow)) as SceneDocumentInput;
    const walls = withOpenings(wallsFromFootprint(rect(0, -4, 6, 4), { material: "plaster-lime" }), "W-01", [
      doorOpening("d-1", 2.5, 0.9, 2.1),
    ]);
    doc.subject = { levels: [{ id: "g", name: "Ground", elevation: 0, height: 2.7, walls }] };
    return planSvg(SceneDocument.parse(doc));
  };
  const svg = box();
  const height = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(svg)![1]);
  const arc = / A[\d.]+ [\d.]+ 0 0 [01] ([\d.]+),([\d.]+)"/.exec(svg)!;
  const leaf = /<path d="M([\d.]+),([\d.]+) A/.exec(svg)!;
  const shutY = Number(arc[2]);
  const leafY = Number(leaf[2]);

  it("draws the south wall at the bottom", () => {
    expect(shutY).toBeGreaterThan(height / 2);
  });

  it("swings the south door up the sheet, north into the room", () => {
    expect(leafY).toBeLessThan(shutY);
  });
});

describe("where walls meet", () => {
  const wall = (id: string, start: [number, number], end: [number, number], openings: Wall["openings"] = []): Wall => ({
    id,
    start,
    end,
    thickness: 0.24,
    material: "m",
    openings,
  });

  it("draws the outline the mesh stands on and the collider is cut to", () => {
    const a = wall("a", [0, 0], [6, 0]);
    const b = wall("b", [0, -4], [0, 0]);
    const ends = wallEnds(a, [a, b]);
    const outline = wallOutline(a, ends).map(([u, v]) => wallPoint(a, u, v));
    expect(wallCorners(a, ends)).toEqual(outline.map(([x, z]) => [x, z]));
    expect(wallSolids(a, 1.2, ends)).toEqual([[...wallCorners(a, ends)].reverse()]);
  });

  it("leaves the pieces beside a door in a sharp corner covering the wall once", () => {
    const turn = (30 * Math.PI) / 180;
    const a = wall("a", [0, 0], [4, 0], [{ id: "d-1", kind: "door", offset: 0.25, width: 0.9, height: 2.1, sill: 0 }]);
    const b = wall("b", [0, 0], [3 * Math.cos(turn), 3 * Math.sin(turn)]);
    const ends = wallEnds(a, [a, b]);
    const pieces = wallSolids(a, 1.2, ends);
    expect(pieces).toHaveLength(2);
    const hole = wallOutline(a, ends, 0.25, 1.15).map(([u, v]) => wallPoint(a, u, v));
    const covered = pieces.reduce((sum, piece) => sum + area(piece), 0) + area(hole);
    expect(covered).toBeCloseTo(area(wallCorners(a, ends)), 9);
  });

  it("bevels a mitre's sharp join rather than spiking past the corner", () => {
    expect(svg).toMatch(/stroke-linejoin="miter" stroke-miterlimit="2"/);
  });
});

describe("a porch against the house", () => {
  type LevelInput = NonNullable<NonNullable<SceneDocumentInput["subject"]>["levels"]>[number];
  type RunInput = NonNullable<NonNullable<SceneDocumentInput["subject"]>["runs"]>[number];
  const FACE = -0.12;
  const house = wallsFromFootprint(rect(0, -4, 6, 4), { material: "plaster-lime" });
  const porch = (height: number): WallSpec[] => [
    { id: "porch-s", start: [FACE, -0.5], end: [-3, -0.5], thickness: 0.08, height, material: "plaster-lime" },
    {
      id: "porch-w",
      start: [-3, -0.5],
      end: [-3, -3.5],
      thickness: 0.08,
      height,
      material: "plaster-lime",
      openings: [doorOpening("gap", 1.0, 1.1, height)],
    },
    { id: "porch-n", start: [-3, -3.5], end: [FACE, -3.5], thickness: 0.08, height, material: "plaster-lime" },
  ];
  const shed = wallsFromFootprint(rect(20, -4, 4, 4), { prefix: "S", material: "plaster-lime", height: 2.5 });
  const posts: RunInput = {
    id: "porch-posts",
    kind: "veranda",
    path: [
      [-3, -0.5],
      [-3, -3.5],
    ],
    width: 0.16,
    height: 2.2,
    spacing: 1.5,
    material: "wood-oak-dark",
  };
  const sheet = (walls: LevelInput["walls"], runs: RunInput[] = [], elevation = 0): string => {
    const doc = JSON.parse(JSON.stringify(greenhollow)) as SceneDocumentInput;
    doc.subject = { levels: [{ id: "g", name: "Ground", elevation, height: 2.7, walls }], runs };
    return planSvg(SceneDocument.parse(doc));
  };
  const count = (text: string, pattern: RegExp): number => (text.match(pattern) ?? []).length;
  const POCHE = /fill="#b8b4ad"/g;
  const SEEN = new RegExp(`fill="none" stroke="#111111" stroke-width="${WEIGHT.seen}" stroke-linejoin`, "g");
  const widthOf = (text: string): number => Number(/viewBox="0 0 ([\d.]+) /.exec(text)?.[1]);

  const bare = sheet(house);
  const low = sheet([...house, ...porch(0.9)]);

  it("draws a wall lower than the cut as a seen outline, with no poché, broken where a gap runs its height", () => {
    expect(count(low, POCHE)).toBe(count(bare, POCHE));
    expect(count(bare, SEEN)).toBe(0);
    expect(count(low, SEEN)).toBe(4);
  });

  it("gives the gap in a low wall no door swing", () => {
    expect(count(low, / A\d/g)).toBe(count(bare, / A\d/g));
  });

  it("widens the sheet and its overall dimension to take in the porch", () => {
    expect(widthOf(low)).toBeCloseTo(widthOf(bare) + 29.2, 6);
    expect(low).toContain(">9160<");
    expect(bare).toContain(">6240<");
  });

  it("draws an attached wall at the cut height as cut, as before", () => {
    const atCut = sheet([...house, ...porch(1.2)]);
    expect(count(atCut, SEEN)).toBe(0);
    expect(count(atCut, POCHE)).toBe(count(bare, POCHE) + 3);
  });

  it("leaves a detached group off the sheet", () => {
    expect(sheet([...house, ...shed])).toBe(bare);
    expect(sheet([...house, ...porch(0.9), ...shed])).toBe(low);
  });

  it("draws one cut square per veranda post on the sheet", () => {
    const withPosts = sheet([...house, ...porch(0.9)], [posts]);
    expect(count(withPosts, POCHE)).toBe(count(low, POCHE) + 3);
    expect(withPosts).toContain(">9200<");
  });

  it("leaves off a veranda the level's cut plane does not cross, or one away from the walls drawn", () => {
    expect(
      sheet(house, [
        {
          ...posts,
          path: [
            [30, -1],
            [30, -3],
          ],
        },
      ]),
    ).toBe(bare);
    const upstairs = sheet([...house, ...porch(0.9)], [posts], 3);
    expect(count(upstairs, POCHE)).toBe(count(low, POCHE));
  });
});
