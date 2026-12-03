import {
  bounds,
  degToRad,
  FIXTURE_KINDS,
  type Fixture,
  type FixtureInput,
  type FixtureKind,
  Fixture as FixtureSchema,
  fixtureFootprint,
  Level,
  Room,
  SceneDocument,
  type SceneDocumentInput,
} from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BED_HEADBOARD, buildFixture, buildFloor, generateScene } from "../src/index.js";
import { faces, normalsAgainstWinding } from "./normals.js";

const TRIANGLE_CEILING = 2000;

const fixture = (kind: FixtureKind, over: Partial<FixtureInput> = {}): Fixture =>
  FixtureSchema.parse({ id: "f", kind, position: [1.5, 0.01, -2], material: "m", ...over });

const triangles = (geometry: THREE.BufferGeometry | null): number => {
  if (geometry === null) return 0;
  const position = geometry.getAttribute("position");
  return (geometry.index === null ? position.count : geometry.index.count) / 3;
};

const extent = (built: ReturnType<typeof buildFixture>): THREE.Box3 => {
  const box = new THREE.Box3();
  for (const geometry of [built.body, built.finish]) {
    if (geometry === null) continue;
    geometry.computeBoundingBox();
    if (geometry.boundingBox !== null) box.union(geometry.boundingBox);
  }
  return box;
};

const tallest = (f: Fixture): number => (f.kind === "bed" ? Math.max(BED_HEADBOARD, f.height) : f.height);

const local = (f: Fixture, x: number, z: number): [number, number] => {
  const yaw = -degToRad(f.rotationY);
  const dx = x - f.position[0];
  const dz = z - f.position[2];
  return [dx * Math.cos(yaw) + dz * Math.sin(yaw), -dx * Math.sin(yaw) + dz * Math.cos(yaw)];
};

const points = (geometry: THREE.BufferGeometry): THREE.Vector3[] => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
};

describe("a fixture's mesh stays inside its declared box", () => {
  const cases = FIXTURE_KINDS.flatMap((kind) => [0, 90, 180, 270].map((rotationY) => [kind, rotationY] as const));

  it.each(cases)("%s turned %i degrees fills its footprint and its height", (kind, rotationY) => {
    const f = fixture(kind, { rotationY });
    const box = extent(buildFixture(f));
    const plan = bounds(fixtureFootprint(f));
    expect(box.min.x).toBeCloseTo(plan.minX, 4);
    expect(box.max.x).toBeCloseTo(plan.maxX, 4);
    expect(box.min.z).toBeCloseTo(plan.minZ, 4);
    expect(box.max.z).toBeCloseTo(plan.maxZ, 4);
    expect(box.min.y).toBeCloseTo(f.position[1], 4);
    expect(box.max.y).toBeCloseTo(f.position[1] + tallest(f), 4);
  });

  it.each(FIXTURE_KINDS)("%s turned 30 degrees stays inside its turned footprint", (kind) => {
    const f = fixture(kind, { rotationY: 30, width: 1.3, depth: 0.7, height: 1.1 });
    const built = buildFixture(f);
    for (const geometry of [built.body, built.finish]) {
      if (geometry === null) continue;
      for (const p of points(geometry)) {
        const [u, v] = local(f, p.x, p.z);
        expect(Math.abs(u)).toBeLessThanOrEqual(f.width / 2 + 1e-4);
        expect(Math.abs(v)).toBeLessThanOrEqual(f.depth / 2 + 1e-4);
      }
    }
  });

  it("follows a stated size: a 2.4 m run of base units is 2.4 m long", () => {
    const f = fixture("base-units", { width: 2.4, position: [0, 0, 0] });
    const box = extent(buildFixture(f));
    expect(box.max.x - box.min.x).toBeCloseTo(2.4, 4);
    expect(box.max.z - box.min.z).toBeCloseTo(0.6, 4);
    expect(box.max.y).toBeCloseTo(0.9, 4);
  });

  it("stands a bed's 1.0 m headboard at its back, above the 0.5 m it is tall", () => {
    const f = fixture("bed", { rotationY: 30 });
    const above = points(buildFixture(f).body).filter((p) => p.y > f.position[1] + f.height + 0.2);
    expect(above.length).toBeGreaterThan(0);
    for (const p of above) expect(local(f, p.x, p.z)[1]).toBeLessThan(-f.depth / 2 + 0.07);
  });

  it("turns the bed's foot and the duvet's fold toward +Z at 0 and toward +X at 90", () => {
    const at = (rotationY: number) => {
      const f = fixture("bed", { rotationY, position: [0, 0, 0] });
      const head = points(buildFixture(f).body).filter((p) => p.y > 0.8);
      const x = head.reduce((sum, p) => sum + p.x, 0) / head.length;
      const z = head.reduce((sum, p) => sum + p.z, 0) / head.length;
      return [x, z];
    };
    expect(at(0)[1]).toBeCloseTo(-0.995, 2);
    expect(at(90)[0]).toBeCloseTo(-0.995, 2);
  });

  it("sets a wc's cistern at its back", () => {
    const f = fixture("wc", { rotationY: 30 });
    const top = points(buildFixture(f).body).filter((p) => p.y > f.position[1] + f.height * 0.6);
    expect(top.length).toBeGreaterThan(0);
    for (const p of top) expect(local(f, p.x, p.z)[1]).toBeLessThan(-f.depth / 2 + 0.19);
  });

  it("lets the worktop overhang the fronts by 2 cm, and recesses the plinth", () => {
    const f = fixture("base-units", { rotationY: 30 });
    const built = buildFixture(f);
    const along = (geometry: THREE.BufferGeometry, keep: (p: THREE.Vector3) => boolean) =>
      Math.max(
        ...points(geometry)
          .filter(keep)
          .map((p) => local(f, p.x, p.z)[1]),
      );
    expect(along(built.finish!, () => true)).toBeCloseTo(0.3, 4);
    expect(along(built.body, () => true)).toBeCloseTo(0.28, 4);
    expect(along(built.body, (p) => p.y < f.position[1] + 0.099)).toBeCloseTo(0.28 - 0.018 - 0.06, 4);
  });
});

describe("a fixture's fronts and finish", () => {
  const frontPanels = (f: Fixture): number => {
    const front = f.depth / 2 - (f.kind === "base-units" || f.kind === "basin" ? 0.02 : 0);
    return faces(buildFixture({ ...f, position: [0, 0, 0] }).body).filter(
      (face) => face.normal.z > 0.99 && Math.abs(face.centroid.z - front) < 1e-4,
    ).length;
  };

  it.each([
    ["base-units", 0.6, 1],
    ["base-units", 2.4, 4],
    ["base-units", 1.0, 2],
    ["wardrobe", 1.2, 2],
    ["wardrobe", 1.8, 3],
    ["wall-units", 1.2, 2],
    ["tall-unit", 0.6, 2],
    ["tall-unit", 1.2, 4],
  ] as const)("cuts a %s %d m wide into %i fronts with 3 mm grooves", (kind, width, count) => {
    expect(frontPanels(fixture(kind, { width }))).toBe(count * 2);
  });

  it("splits a tall unit at the worktop line, 0.9 m", () => {
    const f = fixture("tall-unit", { position: [0, 0, 0] });
    const lows = faces(buildFixture(f).body)
      .filter((face) => face.normal.y < -0.99)
      .map((face) => face.centroid.y);
    expect(lows.some((y) => Math.abs(y - 0.9015) < 1e-4)).toBe(true);
  });

  it.each([
    ["base-units", true],
    ["bed", true],
    ["shower", true],
    ["basin", true],
    ["wall-units", false],
    ["tall-unit", false],
    ["wardrobe", false],
    ["bath", false],
    ["wc", false],
    ["rug", false],
  ] as const)("draws a %s's finish as its own mesh: %s", (kind, has) => {
    expect(buildFixture(fixture(kind)).finish !== null).toBe(has);
  });

  it("sinks the basin's bowl 0.14 m into a 0.16 m ceramic top, facing up into the room, above the cabinet", () => {
    const f = fixture("basin", { position: [0, 0, 0] });
    const built = buildFixture(f);
    const opening = (p: THREE.Vector3) => (p.x / 0.21) ** 2 + ((p.z - 0.03) / 0.15) ** 2 < 0.95;
    const bowl = faces(built.body).filter((face) => opening(face.centroid) && face.centroid.y < f.height - 1e-4);
    expect(bowl.length).toBeGreaterThan(0);
    for (const face of bowl) expect(face.normal.y).toBeGreaterThan(0);
    expect(Math.min(...bowl.map((face) => face.centroid.y))).toBeLessThan(f.height - 0.1);
    const cabinetTop = Math.max(...points(built.finish!).map((p) => p.y));
    expect(cabinetTop).toBeCloseTo(f.height - 0.16, 4);
    expect(Math.min(...points(built.body).map((p) => p.y))).toBeCloseTo(f.height - 0.16, 4);
  });

  it("builds each front as a block reaching back into the carcass, not an 18 mm skin", () => {
    const f = fixture("wardrobe", { position: [0, 0, 0] });
    const backs = faces(buildFixture(f).body).filter(
      (face) => face.normal.z < -0.99 && Math.abs(face.centroid.z - (-f.depth / 2 + 0.01)) < 1e-4,
    );
    expect(backs).toHaveLength(2 * 2);
  });

  it("casts no shadow from the two thin parts, a rug and a shower's glass", () => {
    expect(buildFixture(fixture("rug")).casts).toEqual({ body: false, finish: true });
    expect(buildFixture(fixture("shower")).casts).toEqual({ body: true, finish: false });
    expect(buildFixture(fixture("bed")).casts).toEqual({ body: true, finish: true });
  });

  it("leaves the bath's basin open 0.06 m in from its rim", () => {
    const f = fixture("bath", { position: [0, 0, 0] });
    const inside = faces(buildFixture(f).body).filter(
      (face) => face.normal.y > 0.99 && Math.abs(face.centroid.y - 0.15) < 1e-4,
    );
    expect(inside.length).toBeGreaterThan(0);
    const xs = inside.map((face) => Math.abs(face.centroid.x));
    expect(Math.max(...xs)).toBeLessThan(0.85 - 0.06);
  });
});

describe("a fixture's geometry is sound", () => {
  it.each(FIXTURE_KINDS)("%s winds every face the way its normals point", (kind) => {
    const built = buildFixture(fixture(kind, { rotationY: 30 }));
    expect(normalsAgainstWinding(built.body)).toEqual([]);
    if (built.finish !== null) expect(normalsAgainstWinding(built.finish)).toEqual([]);
  });

  it.each(FIXTURE_KINDS)("%s stays under 2,000 triangles at its default size and 6 m wide", (kind) => {
    for (const over of [{}, { width: 6 }, { width: 6, depth: 6, height: 6 }]) {
      const built = buildFixture(fixture(kind, over));
      expect(triangles(built.body) + triangles(built.finish)).toBeLessThan(TRIANGLE_CEILING);
    }
  });
});

describe("a room's floor finish", () => {
  const level = Level.parse({ id: "L1", name: "Ground", elevation: 0.5, height: 2.7 });
  const room = (polygon: [number, number][]) => Room.parse({ id: "r", name: "Room", use: "living", polygon });
  const square: [number, number][] = [
    [0, 0],
    [4, 0],
    [4, 3],
    [0, 3],
  ];
  const ell: [number, number][] = [
    [0, 0],
    [2, 0],
    [2, -3],
    [3, -3],
    [3, 1],
    [0, 1],
  ];

  it.each([
    ["counter-clockwise", square, 12],
    ["clockwise", [...square].reverse(), 12],
    ["L-shaped", ell, 2 + 4],
  ] as const)("draws a %s room as one upward face 1 cm above the level", (_, polygon, area) => {
    const geometry = buildFloor(room([...polygon]), level);
    const all = faces(geometry);
    expect(all.length).toBe(polygon.length - 2);
    for (const face of all) expect(face.normal.y).toBeCloseTo(1, 6);
    expect(normalsAgainstWinding(geometry)).toEqual([]);
    for (const p of points(geometry)) expect(p.y).toBeCloseTo(0.51, 6);

    let total = 0;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(position, i);
      const b = new THREE.Vector3().fromBufferAttribute(position, i + 1);
      const c = new THREE.Vector3().fromBufferAttribute(position, i + 2);
      total += new THREE.Triangle(a, b, c).getArea();
    }
    expect(total).toBeCloseTo(area, 6);
  });
});

describe("floors and fixtures in a generated scene", () => {
  const doc = (textureRotation?: 0 | 90 | 180 | 270): SceneDocument => {
    const input: SceneDocumentInput = {
      schemaVersion: 1,
      id: "fitted",
      title: "Fitted",
      site: {
        latitude: 45.75,
        longitude: 21.23,
        timezone: "Europe/Bucharest",
        terrain: { kind: "flat", material: "m" },
      },
      solar: { date: "2026-06-21", time: "12:00" },
      materials: {
        m: { label: "M", source: "procedural" },
        sage: { label: "Sage", source: "procedural", baseColor: "#7D8F86" },
        oak: { label: "Oak", source: "polyhaven", slug: "oak_wood_planks", textureScale: 1, textureRotation },
      },
      subject: {
        levels: [
          {
            id: "L1",
            name: "Ground",
            elevation: 0,
            height: 2.7,
            slabs: [{ id: "s", polygon: square4(), material: "m" }],
            rooms: [
              { id: "kitchen", name: "Kitchen", use: "kitchen", polygon: square4(), floor: "oak" },
              {
                id: "store",
                name: "Store",
                use: "store",
                polygon: [
                  [4, 0],
                  [5, 0],
                  [5, 1],
                  [4, 1],
                ],
              },
            ],
          },
        ],
        fixtures: [
          { id: "run", kind: "base-units", position: [2, 0.01, 0.3], width: 2.4, material: "sage", finish: "oak" },
          { id: "bed", kind: "bed", position: [2, 0.01, 2], material: "oak" },
          { id: "mat", kind: "rug", position: [2, 0.01, 2], material: "m" },
        ],
      },
    };
    return SceneDocument.parse(input);
  };
  function square4(): [number, number][] {
    return [
      [0, 0],
      [4, 0],
      [4, 3],
      [0, 3],
    ];
  }

  const generate = (d: SceneDocument) => {
    const map = new THREE.Texture();
    const scene = generateScene(d, {
      includeContext: false,
      includeTerrain: false,
      materials: { maps: (id) => (id === "oak" ? { map } : undefined) },
    });
    return { scene, done: () => (scene.dispose(), map.dispose()) };
  };

  it("draws a floor only for a room that names one, in its level, receiving and casting no shadow", () => {
    const { scene, done } = generate(doc());
    const floor = scene.root.getObjectByName("floor:kitchen") as THREE.Mesh;
    expect(floor.parent?.name).toBe("level:L1");
    expect(floor.receiveShadow).toBe(true);
    expect(floor.castShadow).toBe(false);
    expect((floor.material as THREE.Material).name).toBe("oak");
    expect(scene.root.getObjectByName("floor:store")).toBeUndefined();
    done();
  });

  it("puts each fixture in a group named fixture:<id>, its finish in a mesh of its own", () => {
    const { scene, done } = generate(doc());
    const run = scene.root.getObjectByName("fixture:run")!;
    expect(run.parent?.name).toBe("subject");
    expect(run.children.map((c) => [c.name, ((c as THREE.Mesh).material as THREE.Material).name])).toEqual([
      ["fixture:run:body", "sage"],
      ["fixture:run:finish", "oak"],
    ]);
    const bed = scene.root.getObjectByName("fixture:bed")!;
    expect(bed.children.map((c) => ((c as THREE.Mesh).material as THREE.Material).name)).toEqual(["oak", "oak"]);
    expect(scene.root.getObjectByName("fixture:mat")!.children).toHaveLength(1);
    expect(scene.root.getObjectByName("fixture:mat:body")!.castShadow).toBe(false);
    expect(scene.root.getObjectByName("fixture:run:body")!.castShadow).toBe(true);
    done();
  });

  it("counts floors and fixtures in the subject tier", () => {
    const { scene, done } = generate(doc());
    const bare = SceneDocument.parse({ ...doc(), subject: { ...doc().subject, fixtures: undefined } });
    const { scene: without, done: doneWithout } = generate(bare);
    const added = ["run", "bed", "mat"]
      .flatMap((id) => scene.root.getObjectByName(`fixture:${id}`)!.children)
      .reduce((sum, mesh) => sum + triangles((mesh as THREE.Mesh).geometry), 0);
    expect(scene.stats.subject.meshes - without.stats.subject.meshes).toBe(5);
    expect(scene.stats.subject.triangles - without.stats.subject.triangles).toBe(added);
    done();
    doneWithout();
  });

  const floorUv = (textureRotation?: 0 | 90 | 180 | 270) => {
    const { scene, done } = generate(doc(textureRotation));
    const floor = scene.root.getObjectByName("floor:kitchen") as THREE.Mesh;
    const position = floor.geometry.getAttribute("position");
    const uv = floor.geometry.getAttribute("uv");
    const out = Array.from({ length: position.count }, (_, i) => ({
      x: position.getX(i),
      z: position.getZ(i),
      u: uv.getX(i),
      v: uv.getY(i),
    }));
    done();
    return out;
  };

  it("runs the floor's texture u along x and v along z with no rotation", () => {
    for (const c of floorUv()) {
      expect(c.u).toBeCloseTo(c.x, 5);
      expect(c.v).toBeCloseTo(c.z, 5);
    }
  });

  it("turns the floor's texture a quarter turn with the material's textureRotation 90", () => {
    for (const c of floorUv(90)) {
      expect(c.u).toBeCloseTo(c.z, 5);
      expect(c.v).toBeCloseTo(-c.x, 5);
    }
  });
});
