import { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { generateScene } from "../src/index.js";
import { boxProjectUv } from "../src/uv.js";

const uvsOf = (g: THREE.BufferGeometry) => [...g.getAttribute("uv").array];

describe("boxProjectUv", () => {
  it("ties texture repeats to metres, not to face size", () => {
    const wide = boxProjectUv(new THREE.BoxGeometry(6, 3, 0.3), 1);
    const narrow = boxProjectUv(new THREE.BoxGeometry(1, 3, 0.3), 1);
    const span = (g: THREE.BufferGeometry) => {
      const u = uvsOf(g).filter((_, i) => i % 2 === 0);
      return Math.max(...u) - Math.min(...u);
    };
    expect(span(wide)).toBeCloseTo(6, 5);
    expect(span(narrow)).toBeCloseTo(1, 5);
  });

  it("scales inversely with the tile size", () => {
    const fine = boxProjectUv(new THREE.BoxGeometry(4, 4, 4), 1);
    const coarse = boxProjectUv(new THREE.BoxGeometry(4, 4, 4), 2);
    const span = (g: THREE.BufferGeometry) => {
      const u = uvsOf(g).filter((_, i) => i % 2 === 0);
      return Math.max(...u) - Math.min(...u);
    };
    expect(span(fine) / span(coarse)).toBeCloseTo(2, 5);
  });

  it("keeps each triangle on one projection axis", () => {
    const g = boxProjectUv(new THREE.BoxGeometry(2, 2, 2), 1);
    const uv = uvsOf(g);
    for (let i = 0; i < uv.length; i += 6) {
      const us = [uv[i], uv[i + 2], uv[i + 4]] as number[];
      const vs = [uv[i + 1], uv[i + 3], uv[i + 5]] as number[];
      const area = Math.abs((us[1]! - us[0]!) * (vs[2]! - vs[0]!) - (us[2]! - us[0]!) * (vs[1]! - vs[0]!));
      expect(area).toBeGreaterThan(0);
    }
  });

  it("leaves geometry alone when the tile size is nonsense", () => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const before = uvsOf(box);
    expect(uvsOf(boxProjectUv(box, 0))).toEqual(before);
  });
});

interface Corner {
  x: number;
  y: number;
  z: number;
  normal: string;
  u: number;
  v: number;
}

const cornersOf = (g: THREE.BufferGeometry): Corner[] => {
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const t = g.getAttribute("uv");
  return Array.from({ length: p.count }, (_, i) => ({
    x: p.getX(i),
    y: p.getY(i),
    z: p.getZ(i),
    normal: [n.getX(i), n.getY(i), n.getZ(i)].join(","),
    u: t.getX(i),
    v: t.getY(i),
  }));
};

const TILE = 2;
const block = () => new THREE.BoxGeometry(2, 3, 4).translate(1, 1.5, -2);
const f = (n: number) => Math.fround(n) + 0;
const facing = (corners: Corner[], normal: string) => corners.filter((c) => c.normal === normal);

describe("boxProjectUv turned a quarter turn at a time", () => {
  it("gives today's UVs with no turn: a wall face's u along the wall and v up, the top's u along x and v along z", () => {
    const today = cornersOf(boxProjectUv(block(), TILE));
    expect(cornersOf(boxProjectUv(block(), TILE, 0))).toEqual(today);

    const east = facing(today, "1,0,0");
    expect(east).toHaveLength(6);
    for (const c of east) expect([c.u, c.v]).toEqual([f(c.z / TILE), f(c.y / TILE)]);

    const top = facing(today, "0,1,0");
    expect(top).toHaveLength(6);
    for (const c of top) expect([c.u, c.v]).toEqual([f(c.x / TILE), f(c.z / TILE)]);
  });

  it("stands the image's width up a wall face and lays it along z on the top at one quarter turn", () => {
    const turned = cornersOf(boxProjectUv(block(), TILE, 1));

    const east = facing(turned, "1,0,0");
    expect(east).toHaveLength(6);
    for (const c of east) expect([c.u + 0, c.v + 0]).toEqual([f(c.y / TILE), f(-c.z / TILE)]);

    const top = facing(turned, "0,1,0");
    expect(top).toHaveLength(6);
    for (const c of top) expect([c.u + 0, c.v + 0]).toEqual([f(c.z / TILE), f(-c.x / TILE)]);
  });

  it.each([
    [1, (u: number, v: number) => [v, -u]],
    [2, (u: number, v: number) => [-u, -v]],
    [3, (u: number, v: number) => [-v, u]],
    [4, (u: number, v: number) => [u, v]],
    [-1, (u: number, v: number) => [-v, u]],
  ])("turns every face's (u, v) by %i quarter turns", (turns, turn) => {
    const today = cornersOf(boxProjectUv(block(), TILE));
    const turned = cornersOf(boxProjectUv(block(), TILE, turns));
    expect(turned.map((c) => [c.u + 0, c.v + 0])).toEqual(today.map((c) => turn(c.u, c.v).map((n) => n + 0)));
  });

  it("turns the image without mirroring it", () => {
    const winding = (g: THREE.BufferGeometry) => {
      const uv = uvsOf(g);
      const signs: number[] = [];
      for (let i = 0; i < uv.length; i += 6) {
        const [u0, v0, u1, v1, u2, v2] = uv.slice(i, i + 6) as [number, number, number, number, number, number];
        signs.push(Math.sign((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0)));
      }
      return signs;
    };
    const today = winding(boxProjectUv(block(), TILE));
    for (const turns of [1, 2, 3]) expect(winding(boxProjectUv(block(), TILE, turns))).toEqual(today);
  });
});

describe("a material's textureRotation in a generated scene", () => {
  const wallFaces = (textureRotation?: 0 | 90 | 180 | 270): Corner[] => {
    const doc = SceneDocument.parse({
      schemaVersion: 1,
      id: "boards",
      title: "Boards",
      site: {
        latitude: 45.75,
        longitude: 21.23,
        timezone: "Europe/Bucharest",
        terrain: { kind: "flat", material: "m" },
      },
      solar: { date: "2026-06-21", time: "12:00" },
      materials: {
        m: { label: "M", source: "procedural" },
        boards: { label: "Boards", source: "polyhaven", slug: "brown_planks_09", textureScale: 1, textureRotation },
      },
      subject: {
        levels: [
          {
            id: "L1",
            name: "Ground",
            elevation: 0,
            height: 0.9,
            walls: [{ id: "W-01", start: [0, 0], end: [4, 0], thickness: 0.08, material: "boards" }],
          },
        ],
      },
    });
    const map = new THREE.Texture();
    const scene = generateScene(doc, {
      includeContext: false,
      includeTerrain: false,
      materials: { maps: (id) => (id === "boards" ? { map } : undefined) },
    });
    const wall = scene.root.getObjectByName("wall:W-01") as THREE.Mesh;
    const corners = cornersOf(wall.geometry).filter((c) => Math.abs(Number(c.normal.split(",")[2])) > 0.99);
    scene.dispose();
    map.dispose();
    return corners;
  };

  it("keeps the image's width along a wall with no rotation", () => {
    const faces = wallFaces();
    expect(faces.length).toBeGreaterThan(0);
    for (const c of faces) {
      expect(c.u).toBeCloseTo(c.x, 5);
      expect(c.v).toBeCloseTo(c.y, 5);
    }
  });

  it("stands the image's width up the wall at 90 degrees", () => {
    const faces = wallFaces(90);
    expect(faces.length).toBeGreaterThan(0);
    for (const c of faces) {
      expect(c.u).toBeCloseTo(c.y, 5);
      expect(c.v).toBeCloseTo(-c.x, 5);
    }
  });
});
