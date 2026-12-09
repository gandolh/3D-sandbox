import { type Run, verandaPosts } from "@solstice/schema";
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

describe("buildRun, a veranda", () => {
  const POST = 0.18;
  const HEIGHT = 2.3;
  const UNDER = HEIGHT - 0.16;
  const veranda = (path: Run["path"]) => run({ kind: "veranda", path, width: POST, height: HEIGHT, spacing: 2 });
  const corner = veranda([
    [0, 0],
    [0, 6],
    [4, 6],
  ]);

  type Part = ReturnType<typeof buildRun>["structure"][number];
  const box = (g: Part) => boxOf([g]);
  const parts = (r: Run) => {
    const { structure } = buildRun(r);
    return {
      all: structure,
      posts: structure.filter((g) => Math.abs(box(g).minY) < 1e-6),
      beams: structure.filter((g) => Math.abs(box(g).minY - UNDER) < 1e-6),
      braces: structure.filter((g) => box(g).minY > 1e-6 && box(g).minY < UNDER - 1e-6),
    };
  };
  const centre = (g: Part) => {
    g.computeBoundingBox();
    const c = new THREE.Vector3();
    g.boundingBox!.getCenter(c);
    return [Number(c.x.toFixed(6)), Number(c.z.toFixed(6))];
  };
  const points = (g: Part) => {
    const p = g.getAttribute("position");
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
  };

  it("stands one row of square posts at every bay, one post on the shared corner", () => {
    const { posts } = parts(corner);
    expect(posts.map(centre)).toEqual([
      [0, 0],
      [0, 2],
      [0, 4],
      [0, 6],
      [2, 6],
      [4, 6],
    ]);
    for (const post of posts) {
      const b = box(post);
      expect(b.maxX - b.minX).toBeCloseTo(POST, 6);
      expect(b.maxY).toBeCloseTo(UNDER, 6);
    }
  });

  it("runs a beam along each segment, the post's width wide and 0.16 m deep, up to the declared height", () => {
    const { beams, all } = parts(corner);
    expect(beams).toHaveLength(2);
    const [along, across] = beams.map(box);
    expect(along!.maxY - along!.minY).toBeCloseTo(0.16, 6);
    expect(along!.maxX - along!.minX).toBeCloseTo(POST, 6);
    expect(across!.maxY).toBeCloseTo(HEIGHT, 6);
    expect(boxOf(all).maxY).toBeCloseTo(HEIGHT, 6);
    expect(boxOf(all).minY).toBeCloseTo(0, 6);
  });

  it("braces each post along the run on both sides, and only inward at the path's ends", () => {
    const { posts, braces } = parts(corner);
    expect(braces).toHaveLength(10);
    const touching = posts.map((post) => {
      const p = box(post);
      return braces.filter((brace) => {
        const b = box(brace);
        return b.maxX >= p.minX - 1e-6 && b.minX <= p.maxX + 1e-6 && Math.abs(centre(brace)[1]! - centre(post)[1]!) < 1;
      }).length;
    });
    expect(touching).toEqual([1, 2, 2, 2, 2, 1]);
  });

  it("sets each brace at 45 degrees, from 0.55 m below the beam on the post's face to the beam", () => {
    const { braces } = parts(
      veranda([
        [0, 0],
        [0, 6],
      ]),
    );
    const first = braces.find((b) => box(b).minY > 0 && box(b).maxY <= UNDER + 1e-6 && box(b).maxX < 1)!;
    const face = POST / 2;
    const cut = POST / 2 / Math.SQRT2;
    const onPost = points(first).filter((v) => Math.abs(v.z - face) < 1e-6);
    const onBeam = points(first).filter((v) => Math.abs(v.y - UNDER) < 1e-6);
    expect(new Set(onPost.map((v) => v.y.toFixed(4)))).toEqual(
      new Set([(UNDER - 0.55 - cut).toFixed(4), (UNDER - 0.55 + cut).toFixed(4)]),
    );
    expect(new Set(onBeam.map((v) => v.z.toFixed(4)))).toEqual(
      new Set([(face + 0.55 - cut).toFixed(4), (face + 0.55 + cut).toFixed(4)]),
    );
    const b = box(first);
    expect(b.maxX - b.minX).toBeCloseTo(POST / 2, 6);
  });

  it("puts nothing past the end posts' outer faces", () => {
    const straight = parts(
      veranda([
        [0, 0],
        [0, 6],
      ]),
    );
    const zs = straight.all.flatMap((g) => points(g).map((v) => v.z));
    expect(Math.min(...zs)).toBeCloseTo(-POST / 2, 6);
    expect(Math.max(...zs)).toBeCloseTo(6 + POST / 2, 6);
    const braceZs = straight.braces.flatMap((g) => points(g).map((v) => v.z));
    expect(Math.min(...braceZs)).toBeCloseTo(POST / 2, 6);
    expect(Math.max(...braceZs)).toBeCloseTo(6 - POST / 2, 6);
  });

  it("grows no climber, even when one is declared", () => {
    expect(buildRun({ ...corner, climber: "vine" }).climber).toBeNull();
  });

  it("stands its posts on the stations the plan sheet draws", () => {
    const uneven = veranda([
      [0, 0],
      [0, 0],
      [0, 7.3],
      [5.1, 9.2],
    ]);
    for (const r of [corner, uneven]) {
      const stations = verandaPosts(r).map(({ centre: [x, z] }) => [Number(x.toFixed(6)), Number(z.toFixed(6))]);
      expect(parts(r).posts.map(centre)).toEqual(stations);
    }
  });
});
