import { readFileSync } from "node:fs";
import {
  bounds,
  itemAt,
  loadScene,
  type Plan,
  type Polygon,
  pointInPolygon,
  polygonNetArea,
  type SceneDocument,
  type Slab,
} from "@solstice/schema";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateScene } from "../src/index.js";

const SCENE_IDS = ["greenhollow", "elmsgate", "villa-carpathia"] as const;
const TOLERANCE = 0.001;
const INSET = 0.05;
const STEP = 0.25;

const load = (id: string): SceneDocument =>
  loadScene(JSON.parse(readFileSync(new URL(`../../../scenes/${id}.scene.json`, import.meta.url), "utf8")) as unknown)
    .document;

interface PlacedSlab {
  id: string;
  top: number;
  bottom: number;
  polygon: Polygon;
}

const slabsOf = (doc: SceneDocument): PlacedSlab[] =>
  doc.subject.levels.flatMap((level) =>
    level.slabs.map((slab) => ({
      id: slab.id,
      top: level.elevation,
      bottom: level.elevation - slab.thickness,
      polygon: slab.polygon,
    })),
  );

const reachesGround = (slab: PlacedSlab): boolean => slab.bottom <= TOLERANCE && slab.top >= -TOLERANCE;

const siteRectangle = (doc: SceneDocument): Polygon => {
  const [sx, sz] = doc.site.terrain.size;
  return [
    [-sx / 2, -sz / 2],
    [sx / 2, -sz / 2],
    [sx / 2, sz / 2],
    [-sx / 2, sz / 2],
  ];
};

function distanceToSegment([px, pz]: Plan, [ax, az]: Plan, [bx, bz]: Plan): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function gridInside(polygon: Polygon): Plan[] {
  const box = bounds(polygon);
  const points: Plan[] = [];
  for (let x = box.minX + INSET; x <= box.maxX - INSET + 1e-9; x += STEP) {
    for (let z = box.minZ + INSET; z <= box.maxZ - INSET + 1e-9; z += STEP) {
      const point: Plan = [x, z];
      if (!pointInPolygon(point, polygon)) continue;
      const clear = polygon.every(
        (a, i) => distanceToSegment(point, a, itemAt(polygon, (i + 1) % polygon.length)) >= INSET,
      );
      if (clear) points.push(point);
    }
  }
  return points;
}

function terrainHeightsBelow(root: THREE.Object3D, [x, z]: Plan): number[] {
  const raycaster = new THREE.Raycaster(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
  return raycaster
    .intersectObject(root, true)
    .filter((hit) => hit.object.name === "terrain")
    .map((hit) => hit.point.y);
}

function terrainOf(root: THREE.Object3D): THREE.Mesh {
  const found = root.getObjectByName("terrain");
  if (found === undefined || (found as THREE.Mesh).isMesh !== true) throw new Error("no terrain mesh");
  return found as THREE.Mesh;
}

function upwardArea(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute("position");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const count = geometry.index === null ? position.count : geometry.index.count;
  const vertex = (i: number): number => (geometry.index === null ? i : geometry.index.getX(i));
  let total = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    a.fromBufferAttribute(position, vertex(i));
    b.fromBufferAttribute(position, vertex(i + 1));
    c.fromBufferAttribute(position, vertex(i + 2));
    total += b.sub(a).cross(c.sub(a)).y / 2;
  }
  return total;
}

const withGroundSlabs = (doc: SceneDocument, slabs: Slab[]): SceneDocument => ({
  ...doc,
  subject: {
    ...doc.subject,
    levels: doc.subject.levels.map((level) => (level.elevation === 0 ? { ...level, slabs } : level)),
  },
});

const slab = (id: string, polygon: Slab["polygon"]): Slab => ({
  id,
  polygon,
  thickness: 0.2,
  material: "slab-concrete",
});

describe.each(SCENE_IDS)("the terrain in %s", (id) => {
  const doc = load(id);
  const scene = generateScene(doc);
  scene.root.updateMatrixWorld(true);
  const ground = slabsOf(doc).filter(reachesGround);

  it("has ground-floor slabs to test", () => {
    expect(ground.length).toBeGreaterThan(0);
  });

  it("does not lie in the plane of any ground-floor slab's top", () => {
    const fighting: string[] = [];
    let probes = 0;
    for (const placed of ground) {
      const points = gridInside(placed.polygon);
      expect(points.length).toBeGreaterThan(0);
      for (const point of points) {
        probes++;
        if (terrainHeightsBelow(scene.root, point).some((y) => Math.abs(y - placed.top) <= TOLERANCE)) {
          fighting.push(`${placed.id} at ${point[0].toFixed(2)},${point[1].toFixed(2)}`);
        }
      }
    }
    expect(probes).toBeGreaterThan(0);
    expect(fighting, `${fighting.length} of ${probes} probes hit the terrain at a slab's top`).toEqual([]);
  });

  it("covers the site less the cut slabs, and nothing more", () => {
    const expected = polygonNetArea(
      siteRectangle(doc),
      ground.map((placed) => placed.polygon),
    );
    expect(Math.abs(upwardArea(terrainOf(scene.root).geometry) - expected)).toBeLessThanOrEqual(0.01);
  });
});

describe("a slab clear of the ground", () => {
  const doc = load("elmsgate");
  const first = slabsOf(doc).find((placed) => placed.id === "slab-first");

  it("keeps the grass under it", () => {
    expect(first).toBeDefined();
    if (first === undefined) return;
    expect(reachesGround(first)).toBe(false);

    const alone = withGroundSlabs(doc, []);
    const scene = generateScene(alone);
    scene.root.updateMatrixWorld(true);
    const points = gridInside(first.polygon);
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) {
      expect(terrainHeightsBelow(scene.root, point).some((y) => Math.abs(y) <= TOLERANCE)).toBe(true);
    }
    const [sx, sz] = alone.site.terrain.size;
    expect(Math.abs(upwardArea(terrainOf(scene.root).geometry) - sx * sz)).toBeLessThanOrEqual(0.01);
  });
});

describe("cutting the terrain", () => {
  const base = load("villa-carpathia");
  const [sx, sz] = base.site.terrain.size;
  const half = sx / 2;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const terrainArea = (slabs: Slab[]): number => {
    const scene = generateScene(withGroundSlabs(base, slabs), { includeContext: false });
    return upwardArea(terrainOf(scene.root).geometry);
  };

  it("clips a slab that runs past the edge of the site", () => {
    const over = slab("over", [
      [half - 4, -3],
      [half + 6, -3],
      [half + 6, 3],
      [half - 4, 3],
    ]);
    expect(terrainArea([over])).toBeCloseTo(sx * sz - 4 * 6, 2);
  });

  it("merges slabs that share an edge or overlap", () => {
    const left = slab("left", [
      [-4, -2],
      [0, -2],
      [0, 2],
      [-4, 2],
    ]);
    const right = slab("right", [
      [0, -3],
      [5, -3],
      [5, 3],
      [0, 3],
    ]);
    const inside = slab("inside", [
      [1, -1],
      [2, -1],
      [2, 1],
      [1, 1],
    ]);
    const across = slab("across", [
      [3, -1],
      [7, -1],
      [7, 1],
      [3, 1],
    ]);
    expect(terrainArea([left, right, inside, across])).toBeCloseTo(sx * sz - 16 - 30 - 4, 2);
  });

  it("keeps the grass in a courtyard closed in by slabs", () => {
    const ring = [
      slab("north", [
        [-5, -5],
        [5, -5],
        [5, -3],
        [-5, -3],
      ]),
      slab("south", [
        [-5, 3],
        [5, 3],
        [5, 5],
        [-5, 5],
      ]),
      slab("west", [
        [-5, -3],
        [-3, -3],
        [-3, 3],
        [-5, 3],
      ]),
      slab("east", [
        [3, -3],
        [5, -3],
        [5, 3],
        [3, 3],
      ]),
    ];
    const scene = generateScene(withGroundSlabs(base, ring), { includeContext: false });
    scene.root.updateMatrixWorld(true);
    expect(terrainHeightsBelow(scene.root, [0, 0]).some((y) => Math.abs(y) <= TOLERANCE)).toBe(true);
    expect(terrainHeightsBelow(scene.root, [-4, 0]).some((y) => Math.abs(y) <= TOLERANCE)).toBe(false);
    expect(upwardArea(terrainOf(scene.root).geometry)).toBeCloseTo(sx * sz - (100 - 36), 2);
  });

  it("leaves a slab whose outline crosses itself uncut, and says so once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const bowtie = slab("bowtie", [
      [-2, -2],
      [2, 2],
      [2, -2],
      [-2, 2],
    ]);
    expect(terrainArea([bowtie])).toBeCloseTo(sx * sz, 2);
    const said = warn.mock.calls.map((call) => String(call[0]));
    expect(said.filter((line) => line.includes("bowtie"))).toHaveLength(1);
  });
});
