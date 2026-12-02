import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { afterAll, describe, expect, it } from "vitest";
import { generateScene } from "../src/index.js";

const doc = SceneDocument.parse(
  JSON.parse(readFileSync(fileURLToPath(new URL("../../../scenes/greenhollow.scene.json", import.meta.url)), "utf8")),
);
const scene = generateScene(doc, { includeContext: false, includeTerrain: false });
scene.root.updateMatrixWorld(true);
afterAll(() => scene.dispose());

const HOUSE_OUTSIDE_FACE = -5.65;
const TOLERANCE = 0.02;

const named = (name: string): THREE.Object3D => {
  const object = scene.root.getObjectByName(name);
  if (object === undefined) throw new Error(`no ${name} in the generated scene`);
  return object;
};

const firstHit = (object: THREE.Object3D, x: number, z: number, upward: boolean): number => {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, upward ? -1 : 50, z), new THREE.Vector3(0, upward ? 1 : -1, 0));
  const [hit] = ray.intersectObject(object, true);
  if (hit === undefined) throw new Error(`nothing under or over (${x}, ${z})`);
  return hit.point.y;
};

const found = <T>(item: T | undefined, what: string): T => {
  if (item === undefined) throw new Error(`no ${what} in Greenhollow`);
  return item;
};

const veranda = found(
  doc.subject.runs.find((r) => r.id === "porch-posts"),
  "porch-posts",
);
const roof = found(
  doc.subject.roofs.find((r) => r.id === "roof-porch"),
  "roof-porch",
);
const [from, to] = veranda.path as [[number, number], [number, number]];
const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
const bays = Math.round(length / veranda.spacing);
const posts = Array.from({ length: bays + 1 }, (_, i) => {
  const u = i / bays;
  return [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u] as const;
});

describe("Greenhollow's porch", () => {
  it("stands five oak posts under a clay-tile lean-to", () => {
    expect(veranda.kind).toBe("veranda");
    expect(posts).toHaveLength(5);
    expect(roof.kind).toBe("shed");
    expect(roof.material).toBe("roof-clay-tile");
  });

  it.each(posts.map((p, i) => [i + 1, p] as const))(
    "meets the roof's underside with its beam within 2 cm at post %i, on both faces of the beam",
    (_n, [x, z]) => {
      const face = veranda.width / 2 - 0.001;
      for (const across of [-face, 0, face]) {
        const soffit = firstHit(named("roof:roof-porch"), x + across, z, true);
        const beamTop = firstHit(named("run:porch-posts"), x + across, z, false);
        expect(Math.abs(soffit - beamTop)).toBeLessThan(TOLERANCE);
      }
    },
  );

  it("keeps its boards, posts and roof outside the house wall's outside face", () => {
    for (const name of ["wall:porch-w", "wall:porch-n", "wall:porch-s", "run:porch-posts", "roof:roof-porch"]) {
      const box = new THREE.Box3().setFromObject(named(name));
      expect(box.max.x, name).toBeLessThanOrEqual(HOUSE_OUTSIDE_FACE + 1e-5);
    }
  });

  it("boards its three open sides 0.9 m high", () => {
    for (const name of ["wall:porch-w", "wall:porch-n", "wall:porch-s"]) {
      const box = new THREE.Box3().setFromObject(named(name));
      expect(box.min.y, name).toBeCloseTo(0, 6);
      expect(box.max.y, name).toBeCloseTo(0.9, 6);
    }
  });
});
