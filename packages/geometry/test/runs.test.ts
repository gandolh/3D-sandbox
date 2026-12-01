import type { Run } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildRun, type Canopy, runLength } from "../src/subject/runs.js";

const run = (over: Partial<Run> = {}): Run => ({
  id: "r",
  kind: "pergola",
  path: [
    [0, 0],
    [0, 12],
  ],
  width: 3.6,
  height: 2.6,
  spacing: 3,
  material: "steel",
  ...over,
});

const boxOf = (geometries: { getAttribute(n: string): { array: ArrayLike<number> } }[]) => {
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const g of geometries) {
    const p = g.getAttribute("position").array;
    for (let i = 0; i < p.length; i += 3) {
      minX = Math.min(minX, p[i]!);
      maxX = Math.max(maxX, p[i]!);
      minY = Math.min(minY, p[i + 1]!);
      maxY = Math.max(maxY, p[i + 1]!);
    }
  }
  return { minX, maxX, minY, maxY };
};

const canopyBox = (canopy: Canopy) => {
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const position = canopy.geometry.getAttribute("position");
  for (const matrix of canopy.transforms) {
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrix);
      box.expandByPoint(point);
    }
  }
  return { minX: box.min.x, maxX: box.max.x, minY: box.min.y, maxY: box.max.y };
};

describe("runLength", () => {
  it("sums the segments of a polyline", () => {
    expect(
      runLength(
        run({
          path: [
            [0, 0],
            [0, 3],
            [4, 3],
          ],
        }),
      ),
    ).toBeCloseTo(7, 6);
  });

  it("ignores a repeated point", () => {
    expect(
      runLength(
        run({
          path: [
            [0, 0],
            [0, 0],
            [0, 5],
          ],
        }),
      ),
    ).toBeCloseTo(5, 6);
  });
});

describe("buildRun", () => {
  it("builds a hedge as one solid per segment, with no climber", () => {
    const { structure, climber } = buildRun(
      run({
        kind: "hedge",
        path: [
          [0, 0],
          [0, 10],
        ],
      }),
    );
    expect(structure).toHaveLength(1);
    expect(climber).toBeNull();
  });

  it("stands a hedge on the ground at its declared height", () => {
    const { structure } = buildRun(run({ kind: "hedge", height: 1.6 }));
    const box = boxOf(structure);
    expect(box.minY).toBeCloseTo(0, 6);
    expect(box.maxY).toBeCloseTo(1.6, 6);
  });

  it("puts posts down both sides of a pergola", () => {
    const { structure } = buildRun(run());
    const box = boxOf(structure);
    expect(box.maxX - box.minX).toBeGreaterThan(3.6);
    expect(box.maxY).toBeCloseTo(2.6, 1);
  });

  it("stands a fence on one line of posts, not two", () => {
    const fence = run({ kind: "fence", width: 0.07, height: 1.05, spacing: 1.1 });
    const { structure } = buildRun(fence);
    const box = boxOf(structure);
    expect(box.maxX - box.minX).toBeLessThanOrEqual(0.08 + 1e-6);
  });

  it("gives a fence a top rail and a mid rail", () => {
    const fence = run({ kind: "fence", width: 0.07, height: 1.2, spacing: 1.1 });
    const pergola = run();
    const rails = buildRun(fence).structure.filter((g) => {
      const y = g.getAttribute("position").array;
      let min = Infinity;
      for (let i = 1; i < y.length; i += 3) min = Math.min(min, y[i]!);
      return min > 0.3;
    });
    expect(rails.length).toBeGreaterThanOrEqual(2);
    expect(buildRun(pergola).structure.length).toBeGreaterThan(0);
  });

  it("keeps two rows for the runs that actually span something", () => {
    for (const kind of ["pergola", "colonnade"] as const) {
      const box = boxOf(buildRun(run({ kind, width: 3.6 })).structure);
      expect(box.maxX - box.minX).toBeGreaterThan(3.6);
    }
  });

  it("only grows a climber on a pergola that declares one", () => {
    expect(buildRun(run()).climber).toBeNull();
    expect(buildRun(run({ climber: "vine" })).climber!.transforms.length).toBeGreaterThan(0);
    expect(buildRun(run({ kind: "fence", climber: "vine" })).climber).toBeNull();
  });

  it("sits the climber on the beams, hanging a little through them", () => {
    const { structure, climber } = buildRun(run({ climber: "vine" }));
    const top = boxOf(structure).maxY;
    const canopy = canopyBox(climber!);
    expect(canopy.maxY).toBeGreaterThan(top);
    expect(top - canopy.minY).toBeLessThan(0.4);
  });

  it("crosses each cluster, so it reads from below as well as from the side", () => {
    const { climber } = buildRun(run({ climber: "vine" }));
    const geometry = climber!.geometry;
    const p = geometry.getAttribute("position");
    const count = geometry.index === null ? p.count : geometry.index.count;
    expect(count / 3).toBe(4);

    const normals: THREE.Vector3[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1);
      c.fromBufferAttribute(p, i + 2);
      normals.push(b.clone().sub(a).cross(c.clone().sub(a)).normalize());
    }
    const across = normals.find((n) => Math.abs(n.dot(normals[0]!)) < 0.01);
    expect(across, "the two quads are not at right angles").toBeDefined();
  });

  it("builds the climber from many small clusters, not one slab", () => {
    const { climber } = buildRun(run({ climber: "vine" }));
    expect(climber!.transforms.length).toBeGreaterThan(200);
    const box = canopyBox(climber!);
    expect(box.maxX - box.minX).toBeGreaterThan(3);
    expect(box.maxY - box.minY).toBeLessThan(1);
  });

  it("is deterministic in the run's id", () => {
    const first = buildRun(run({ id: "p1", climber: "vine" })).climber!;
    const again = buildRun(run({ id: "p1", climber: "vine" })).climber!;
    expect(again.transforms.map((m) => m.elements.join(","))).toEqual(
      first.transforms.map((m) => m.elements.join(",")),
    );

    const other = buildRun(run({ id: "p2", climber: "vine" })).climber!;
    expect(other.transforms[0]!.elements.join(",")).not.toBe(first.transforms[0]!.elements.join(","));
  });

  it("forces the last bay onto the path's end", () => {
    const { structure } = buildRun(
      run({
        path: [
          [0, 0],
          [0, 10],
        ],
      }),
    );
    const zs = structure.flatMap((g) => {
      const p = g.getAttribute("position").array;
      const out: number[] = [];
      for (let i = 2; i < p.length; i += 3) out.push(p[i]!);
      return out;
    });
    expect(Math.max(...zs)).toBeCloseTo(10, 1);
    expect(Math.min(...zs)).toBeCloseTo(0, 1);
  });
});
