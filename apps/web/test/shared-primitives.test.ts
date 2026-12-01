import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildRun, scatterInstances, wallSolid } from "@solstice/geometry";
import { wallColliders } from "@solstice/physics";
import {
  estimateScatterInstances,
  type Level,
  lintScene,
  POST_WIDTH,
  type Run,
  ScatterField,
  SceneDocument,
  type Wall,
  wallAngle,
  wallBearing,
  wallLength,
} from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { setWallBearing } from "../src/lib/entities.js";

const level: Level = {
  id: "L1",
  name: "Ground",
  elevation: 0,
  height: 2.7,
  walls: [],
  rooms: [],
  slabs: [],
};

const wall: Wall = {
  id: "W-01",
  start: [1, -2],
  end: [5, 3],
  thickness: 0.24,
  material: "m",
  openings: [],
};

describe("wall orientation", () => {
  it("points the mesh's long axis from start to end", () => {
    const geometry = wallSolid(wall, level);
    const position = geometry.getAttribute("position");

    let far = { x: 0, z: 0, d: -Infinity };
    const [mx, mz] = [(1 + 5) / 2, (-2 + 3) / 2];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) - mx;
      const z = position.getZ(i) - mz;
      const d = Math.hypot(x, z);
      if (d > far.d) far = { x, z, d };
    }

    const wanted = Math.hypot(5 - 1, 3 - -2);
    const along = (far.x * (5 - 1) + far.z * (3 - -2)) / wanted;
    expect(along).toBeGreaterThan(0);
    expect(Math.abs(along)).toBeCloseTo(wanted / 2, 2);

    geometry.dispose();
  });

  it("gives the collider the same yaw the mesh is rotated by", () => {
    const colliders = wallColliders(wall, level);
    expect(colliders).toHaveLength(1);
    expect(colliders[0]!.rotationY).toBe(wallAngle(wall));
  });

  it("agrees on which way that yaw points in plan space", () => {
    const yaw = wallAngle(wall);
    const length = Math.hypot(5 - 1, 3 - -2);
    expect(Math.cos(yaw) * length).toBeCloseTo(5 - 1);
    expect(-Math.sin(yaw) * length).toBeCloseTo(3 - -2);
  });
});

describe("run orientation", () => {
  const run = (kind: Run["kind"], width: number): Run => ({
    id: "r",
    kind,
    path: [wall.start, wall.end],
    width,
    height: 2.4,
    spacing: 20,
    material: "m",
  });
  const yaw = wallAngle(wall);
  const dir = [Math.cos(yaw), -Math.sin(yaw)] as const;
  const length = Math.hypot(5 - 1, 3 - -2);
  const centre = (g: THREE.BufferGeometry): [number, number] => {
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new THREE.Vector3());
    return [c.x, c.z];
  };

  it("lays a hedge along the line `wallAngle` gives its path", () => {
    const [hedge] = buildRun(run("hedge", 0.1)).structure;
    const position = hedge!.getAttribute("position");
    const [mx, mz] = [(1 + 5) / 2, (-2 + 3) / 2];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) - mx;
      const z = position.getZ(i) - mz;
      expect(Math.abs(x * dir[0] + z * dir[1])).toBeLessThanOrEqual(length / 2 + 1e-6);
      expect(Math.abs(-x * dir[1] + z * dir[0])).toBeLessThanOrEqual(0.05 + 1e-6);
    }
  });

  it("stands a colonnade's two rows square across that line", () => {
    const { structure } = buildRun(run("colonnade", 1.2));
    const [a, b] = [centre(structure[0]!), centre(structure[1]!)];
    const across: [number, number] = [b[0] - a[0], b[1] - a[1]];
    expect(across[0] * dir[0] + across[1] * dir[1]).toBeCloseTo(0, 6);
    expect(Math.hypot(across[0], across[1])).toBeCloseTo(1.2, 6);
    expect((a[0] + b[0]) / 2).toBeCloseTo(wall.start[0], 6);
    expect((a[1] + b[1]) / 2).toBeCloseTo(wall.start[1], 6);
  });
});

const field = (over: Record<string, unknown>): ScatterField =>
  ScatterField.parse({
    id: "f",
    assets: ["a/b"],
    area: [
      [0, 0],
      [0, 40],
      [40, 40],
      [40, 0],
    ],
    density: 3,
    seed: 7,
    height: 4,
    ...over,
  });

describe("scatter instance count", () => {
  it("places exactly what the estimate promised, scattered", () => {
    const f = field({});
    expect(scatterInstances(f)).toHaveLength(estimateScatterInstances(f).instances);
  });

  const L = [
    [0, 0],
    [0, 40],
    [20, 40],
    [20, 20],
    [40, 20],
    [40, 0],
  ];
  const hole = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ];
  const straddling = [
    [30, 10],
    [30, 30],
    [60, 30],
    [60, 10],
  ];

  it.each([
    ["rows, rectangle", { arrangement: "rows", rowSpacing: [3, 4] }],
    ["rows, with an exclusion", { arrangement: "rows", rowSpacing: [3, 4], exclude: [hole] }],
    ["rows, concave field", { arrangement: "rows", rowSpacing: [3, 4], area: L }],
    ["scattered, with an exclusion", { exclude: [hole] }],
    ["scattered, straddling exclusion", { exclude: [straddling] }],
    ["scattered, concave field", { area: L }],
  ])("agrees with the estimate — %s", (_name, over) => {
    const f = field(over);
    expect(scatterInstances(f)).toHaveLength(estimateScatterInstances(f).instances);
  });

  it("quotes the concave row field at what it actually plants", () => {
    const f = field({ arrangement: "rows", rowSpacing: [3, 4], area: L });
    expect(estimateScatterInstances(f).instances).toBe(100);
  });

  it("counts the row lattice the generator actually walks", () => {
    const f = field({ arrangement: "rows", rowSpacing: [3, 4] });
    expect(estimateScatterInstances(f).instances).toBe(13 * 10);
  });
});

describe("post width", () => {
  const greenhollow = SceneDocument.parse(
    JSON.parse(readFileSync(fileURLToPath(new URL("../../../scenes/greenhollow.scene.json", import.meta.url)), "utf8")),
  );

  const colonnade = (width: number): Run => ({
    id: "col",
    kind: "colonnade",
    path: [
      [0, 0],
      [6, 0],
    ],
    width,
    height: 3,
    spacing: 3,
    material: greenhollow.subject.runs.find((r) => r.kind === "colonnade")!.material,
  });

  const gap = (width: number): number => {
    const { structure } = buildRun(colonnade(width));
    const [a, b] = structure.slice(0, 2).map((g) => {
      g.computeBoundingBox();
      return g.boundingBox!;
    });
    return Math.max(a!.min.z, b!.min.z) - Math.min(a!.max.z, b!.max.z);
  };

  const warns = (width: number): boolean => {
    const doc = structuredClone(greenhollow);
    doc.subject.runs = [colonnade(width)];
    return lintScene(doc).some((f) => f.rule === "run-is-well-formed" && f.message.includes("narrower"));
  };

  it("draws a post exactly the constant's width", () => {
    const [post] = buildRun(colonnade(1)).structure;
    post!.computeBoundingBox();
    expect(post!.boundingBox!.max.x - post!.boundingBox!.min.x).toBeCloseTo(POST_WIDTH, 6);
    expect(post!.boundingBox!.max.z - post!.boundingBox!.min.z).toBeCloseTo(POST_WIDTH, 6);
  });

  it.each([0.05, 0.079, 0.081, 0.12, 0.159, 0.3])("warns at %f m exactly when the rows overlap", (width) => {
    expect(warns(width)).toBe(gap(width) < 0);
  });
});

describe("setWallBearing", () => {
  it.each([0, 37, 90, 180, 251, 270])("is wallBearing's inverse at %i°", (bearing) => {
    const turned = structuredClone(wall);
    setWallBearing(turned, bearing);
    expect(wallBearing(turned)).toBeCloseTo(bearing, 9);
    expect(wallLength(turned)).toBeCloseTo(wallLength(wall), 9);
  });

  it("turns bearing 0 toward −Z, which is north", () => {
    const turned = structuredClone(wall);
    setWallBearing(turned, 0);
    expect(turned.end[0]).toBeCloseTo(turned.start[0], 9);
    expect(turned.end[1]).toBeLessThan(turned.start[1]);
  });
});
