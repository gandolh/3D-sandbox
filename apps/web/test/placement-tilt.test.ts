import { type AssetGeometry, assetSourceFrom, generateScene, prepareAsset } from "@solstice/geometry";
import { type Placement, SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { collidersFor, placementBox, placementCentre, sizesFromMap } from "../src/lib/physics.js";
import { DEFAULT_SCENE_ID, sceneById } from "../src/scenes.js";

const ASSET = "polyhaven/carved_wooden_plate";
const PLATE: [number, number, number] = [0.272, 0.038, 0.269];
const MARK = 0.02;

const plateModel = (marked = true): AssetGeometry => {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(...PLATE), new THREE.MeshStandardMaterial({ name: "body" }));
  body.position.set(0, PLATE[1] / 2, 0);
  root.add(body);
  if (marked) {
    const up = new THREE.Mesh(new THREE.BoxGeometry(MARK, MARK, MARK), new THREE.MeshStandardMaterial({ name: "up" }));
    up.position.set(0, PLATE[1] + MARK / 2, 0);
    root.add(up);
  }
  return prepareAsset(root);
};

const base = SceneDocument.parse(sceneById(DEFAULT_SCENE_ID)!.json);

const withPlate = (pose: Partial<Placement>): SceneDocument =>
  SceneDocument.parse({
    ...base,
    subject: {
      ...base.subject,
      placements: [{ id: "plate", asset: ASSET, position: [2, 1.6, -3], ...pose }],
    },
  });

const build = (doc: SceneDocument, asset = plateModel()) => {
  const scene = generateScene(doc, { assets: assetSourceFrom(new Map([[ASSET, asset]])) });
  const group = scene.subject.getObjectByName("placement:plate")!;
  const parts = group.children as THREE.Mesh[];
  return { scene, group, parts, asset };
};

const centreOf = (mesh: THREE.Mesh): THREE.Vector3 => {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
};

const facing = (degrees: number): THREE.Vector3 =>
  new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(degrees)), 0, Math.cos(THREE.MathUtils.degToRad(degrees)));

const colliderOf = (doc: SceneDocument, size: readonly [number, number, number]) =>
  collidersFor(doc, sizesFromMap(new Map([[ASSET, size]]))).find((c) => c.entity === "plate")!;

const worldBoundsOf = (c: { halfExtents: number[]; position: number[]; rotationY: number }): THREE.Box3 => {
  const [hx, hy, hz] = c.halfExtents as [number, number, number];
  const box = new THREE.Box3();
  for (const x of [-hx, hx])
    for (const y of [-hy, hy])
      for (const z of [-hz, hz]) {
        const corner = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rotationY);
        box.expandByPoint(corner.add(new THREE.Vector3(...(c.position as [number, number, number]))));
      }
  return box;
};

const gap = (a: THREE.Box3, b: THREE.Box3): number =>
  Math.max(
    ...[...a.min.toArray(), ...a.max.toArray()].map((v, i) =>
      Math.abs(v - [...b.min.toArray(), ...b.max.toArray()][i]!),
    ),
  );

describe("a placement tilted about its own x axis", () => {
  it.each([0, 90, 180, -90, 30])("at a tilt of 90 lays the model's up axis along its facing, turned %i", (turn) => {
    const { scene, parts } = build(withPlate({ rotationY: turn, rotationX: 90 }));
    const [body, up] = parts;
    const axis = centreOf(up!).sub(centreOf(body!)).normalize();

    expect(axis.x).toBeCloseTo(facing(turn).x, 4);
    expect(axis.y).toBeCloseTo(0, 4);
    expect(axis.z).toBeCloseTo(facing(turn).z, 4);
    scene.dispose();
  });

  it("at a tilt of -90 lays the up axis against its facing, so a flat model faces the wall", () => {
    const { scene, parts } = build(withPlate({ rotationY: 180, rotationX: -90 }));
    const [body, up] = parts;
    const axis = centreOf(up!).sub(centreOf(body!)).normalize();

    expect(axis.z).toBeCloseTo(-facing(180).z, 4);
    scene.dispose();
  });

  it("stands a flat model upright with its back on the stated position", () => {
    const { scene, group } = build(withPlate({ rotationY: 180, rotationX: 90 }));
    const bounds = new THREE.Box3().setFromObject(group);
    const height = PLATE[1] + MARK;

    expect(bounds.max.z).toBeCloseTo(-3, 6);
    expect(bounds.min.z).toBeCloseTo(-3 - height, 6);
    expect(bounds.min.y).toBeCloseTo(1.6 - PLATE[2] / 2, 6);
    expect(bounds.max.y).toBeCloseTo(1.6 + PLATE[2] / 2, 6);
    scene.dispose();
  });

  it.each([
    [90, 90],
    [90, 180],
    [30, -90],
    [-60, 0],
  ])("takes a collider that matches the mesh's bounds at a tilt of %i, turned %i", (tilt, turn) => {
    const doc = withPlate({ rotationY: turn, rotationX: tilt, scale: 1.5 });
    const { scene, group, asset } = build(doc, plateModel(false));
    const collider = colliderOf(doc, asset.size);

    expect(gap(worldBoundsOf(collider), new THREE.Box3().setFromObject(group))).toBeLessThan(1e-6);
    scene.dispose();
  });

  it("hangs a plate on a wall as a thin slab that keeps out of the room", () => {
    const doc = withPlate({ rotationY: 180, rotationX: 90 });
    const collider = colliderOf(doc, PLATE);
    const bounds = worldBoundsOf(collider);

    expect(collider.halfExtents[0]).toBeCloseTo(PLATE[0] / 2, 6);
    expect(collider.halfExtents[1]).toBeCloseTo(PLATE[2] / 2, 6);
    expect(collider.halfExtents[2]).toBeCloseTo(PLATE[1] / 2, 6);
    expect(bounds.max.z).toBeCloseTo(-3, 6);
    expect(bounds.min.z).toBeCloseTo(-3 - PLATE[1], 6);
    expect(collider.position[1]).toBeCloseTo(1.6, 6);
  });

  it("drops from the same centre the collider stands on", () => {
    const placement = withPlate({ rotationY: 90, rotationX: 90 }).subject.placements[0]!;
    const box = placementBox(placement, PLATE);
    const centre = placementCentre(placement, PLATE);

    expect(box.position).toEqual(placement.position.map((v, axis) => v + centre[axis]!));
  });
});

describe("a placement with no tilt", () => {
  const today = (asset: AssetGeometry, placement: Placement): Float32Array[] =>
    asset.parts.map((part) => {
      const geometry = part.geometry.clone();
      geometry.scale(placement.scale, placement.scale, placement.scale);
      geometry.rotateY(THREE.MathUtils.degToRad(placement.rotationY));
      geometry.translate(...placement.position);
      return geometry.getAttribute("position").array as Float32Array;
    });

  it.each([undefined, 0])("builds exactly today's transform when the tilt is %s", (rotationX) => {
    const doc = withPlate({ rotationY: 35, scale: 1.2, ...(rotationX === undefined ? {} : { rotationX }) });
    const { scene, parts, asset } = build(doc);

    expect(parts.map((part) => part.geometry.getAttribute("position").array)).toEqual(
      today(asset, doc.subject.placements[0]!),
    );
    scene.dispose();
  });

  it.each([undefined, 0])("keeps today's collider when the tilt is %s", (rotationX) => {
    const doc = withPlate({ rotationY: 35, scale: 1.2, ...(rotationX === undefined ? {} : { rotationX }) });
    const collider = colliderOf(doc, PLATE);

    expect(collider.halfExtents).toEqual([(0.272 * 1.2) / 2, (0.038 * 1.2) / 2, (0.269 * 1.2) / 2]);
    expect(collider.position).toEqual([2, 1.6 + (0.038 * 1.2) / 2, -3]);
    expect(collider.rotationY).toBe(THREE.MathUtils.degToRad(35));
  });
});
