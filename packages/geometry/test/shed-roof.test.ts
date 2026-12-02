import { Roof, SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildRoof, generateScene, roofRise } from "../src/index.js";
import { faces, inwardFaces, normalsAgainstWinding } from "./normals.js";

const BASE = 2.2;
const PITCH = 15;
const SLAB = 0.25;
const SLOPE = Math.tan((PITCH * Math.PI) / 180);

const shed = (fall: number | undefined, pitch = PITCH) =>
  Roof.parse({
    id: "R-02",
    kind: "shed",
    footprint: [
      [-2, 1],
      [4, 1],
      [4, 4],
      [-2, 4],
    ],
    baseElevation: BASE,
    pitch,
    overhang: 0,
    material: "roof",
    ...(fall === undefined ? {} : { fall }),
  });

const points = (geometry: THREE.BufferGeometry) => {
  const p = geometry.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
};

const heightsAlong = (geometry: THREE.BufferGeometry, axis: "x" | "z", at: number) =>
  [...new Set(points(geometry).flatMap((v) => (Math.abs(v[axis] - at) < 1e-6 ? [v.y.toFixed(4)] : [])))].sort();

const EDGES = [
  { fall: 0, axis: "z", low: 1, high: 4, span: 3, downhill: [0, -1] },
  { fall: 90, axis: "x", low: 4, high: -2, span: 6, downhill: [1, 0] },
  { fall: 180, axis: "z", low: 4, high: 1, span: 3, downhill: [0, 1] },
  { fall: 270, axis: "x", low: -2, high: 4, span: 6, downhill: [-1, 0] },
] as const;

describe("buildRoof, a shed", () => {
  it.each(EDGES)("puts the low eave on the side a fall of $fall° points at", ({ fall, axis, low, high, span }) => {
    const geometry = buildRoof(shed(fall));
    const rise = span * SLOPE;
    expect(heightsAlong(geometry, axis, low)).toEqual([BASE.toFixed(4), (BASE + SLAB).toFixed(4)]);
    expect(heightsAlong(geometry, axis, high)).toEqual([(BASE + rise).toFixed(4), (BASE + rise + SLAB).toFixed(4)]);
    expect(roofRise(shed(fall))).toBeCloseTo(rise, 9);
  });

  it.each(EDGES)("tilts the top toward a fall of $fall°, and the soffit away from it", ({ fall, downhill }) => {
    const all = faces(buildRoof(shed(fall)));
    const top = all.filter((f) => f.normal.y > 0.5);
    const soffit = all.filter((f) => f.normal.y < -0.5);
    expect(top).toHaveLength(2);
    expect(soffit).toHaveLength(2);
    const angle = (PITCH * Math.PI) / 180;
    for (const face of top) {
      expect(face.normal.x).toBeCloseTo(downhill[0] * Math.sin(angle), 6);
      expect(face.normal.z).toBeCloseTo(downhill[1] * Math.sin(angle), 6);
    }
    for (const face of soffit) {
      expect(face.normal.x).toBeCloseTo(-downhill[0] * Math.sin(angle), 6);
      expect(face.normal.z).toBeCloseTo(-downhill[1] * Math.sin(angle), 6);
    }
  });

  it.each(EDGES)("faces every side outward with a fall of $fall°", ({ fall }) => {
    const geometry = buildRoof(shed(fall));
    expect(faces(geometry)).toHaveLength(12);
    expect(inwardFaces(geometry)).toEqual([]);
    expect(normalsAgainstWinding(geometry)).toEqual([]);
  });

  it("covers the footprint in plan and stands its underside on baseElevation at the eave", () => {
    const geometry = buildRoof(shed(180));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect([box.min.x, box.max.x, box.min.z, box.max.z]).toEqual([-2, 4, 1, 4]);
    expect(box.min.y).toBeCloseTo(BASE, 6);
    expect(box.max.y).toBeCloseTo(BASE + 3 * SLOPE + SLAB, 6);
  });

  it("reads a fall of -90 or 450 as 270 or 90", () => {
    expect(points(buildRoof(shed(-90)))).toEqual(points(buildRoof(shed(270))));
    expect(points(buildRoof(shed(450)))).toEqual(points(buildRoof(shed(90))));
  });

  it("lies level at a pitch of 0, a 0.25 m slab like the flat roof", () => {
    const geometry = buildRoof(shed(90, 0));
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.y).toBeCloseTo(BASE, 6);
    expect(geometry.boundingBox!.max.y).toBeCloseTo(BASE + SLAB, 6);
    expect(roofRise(shed(90, 0))).toBe(0);
  });

  it("draws a shed with no fall, which lint rejects, as falling north rather than throwing", () => {
    expect(() => buildRoof(shed(undefined))).not.toThrow();
    expect(points(buildRoof(shed(undefined)))).toEqual(points(buildRoof(shed(0))));
    expect(points(buildRoof(shed(undefined))).every((v) => Number.isFinite(v.y))).toBe(true);
  });

  it("goes into the generated scene under the roof's name, beside a veranda", () => {
    const doc = SceneDocument.parse({
      schemaVersion: 1,
      id: "porch",
      title: "Porch",
      site: { latitude: 47.7, longitude: 23.9, timezone: "Europe/Bucharest", terrain: { kind: "flat", material: "m" } },
      solar: { date: "2026-06-21", time: "12:00" },
      materials: { m: { label: "M", source: "procedural", baseColor: "#8A5A35" } },
      subject: {
        roofs: [{ ...shed(180), material: "m" }],
        runs: [
          {
            id: "prispa",
            kind: "veranda",
            path: [
              [-2, 3.8],
              [4, 3.8],
            ],
            width: 0.18,
            height: BASE,
            spacing: 2,
            material: "m",
          },
        ],
      },
    });
    const scene = generateScene(doc, { includeContext: false, includeTerrain: false });
    const names: string[] = [];
    scene.root.traverse((o) => names.push(o.name));
    expect(names).toContain("roof:R-02");
    expect(names).toContain("run:prispa");
    scene.dispose();
  });
});
