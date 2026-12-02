import { readFileSync } from "node:fs";
import { loadScene } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { type AssetGeometry, assetSourceFrom, generateScene, prepareAsset } from "../src/index.js";

const boxAt = (material: THREE.Material, x: number, size: [number, number, number] = [1, 1, 1]): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(x, size[1] / 2 + 3, 5);
  return mesh;
};

const boundsOf = (geometry: THREE.BufferGeometry): THREE.Box3 => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.clone();
};

const twoMaterialModel = () => {
  const fabric = new THREE.MeshStandardMaterial({ name: "fabric" });
  const wood = new THREE.MeshStandardMaterial({ name: "wood" });
  const root = new THREE.Group();
  root.add(boxAt(fabric, -1), boxAt(wood, 2, [1, 2, 1]), boxAt(fabric, 0.5));
  return { root, fabric, wood };
};

describe("preparing a model", () => {
  it("keeps one part per material, each with its glTF material", () => {
    const { root, fabric, wood } = twoMaterialModel();
    const asset = prepareAsset(root);

    expect(asset.parts.map((part) => part.material)).toEqual([fabric, wood]);
    expect(asset.parts[0]!.material).toBe(fabric);
    expect(asset.parts[1]!.material).toBe(wood);
    expect(asset.parts.map((part) => part.geometry.getAttribute("position").count / 3)).toEqual([24, 12]);
    expect(asset.triangles).toBe(36);
  });

  it("measures and centres the whole model, as one merged geometry did", () => {
    const { root } = twoMaterialModel();
    const world = new THREE.Box3().setFromObject(root);
    const asset = prepareAsset(root);

    expect(asset.size).toEqual([4, 2, 1]);
    expect(asset.size).toEqual(world.getSize(new THREE.Vector3()).toArray());

    const union = new THREE.Box3();
    for (const part of asset.parts) union.union(boundsOf(part.geometry));
    expect(union.min.toArray()).toEqual([-2, 0, -0.5]);
    expect(union.max.toArray()).toEqual([2, 2, 0.5]);

    const wood = boundsOf(asset.parts[1]!.geometry);
    expect(wood.min.toArray()).toEqual([1, 0, -0.5]);
    expect(wood.max.toArray()).toEqual([2, 2, 0.5]);
  });

  it("gives every part position, normal and uv, and no vertex colours", () => {
    const tinted = new THREE.MeshStandardMaterial({ vertexColors: true });
    const box = new THREE.BoxGeometry();
    box.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(new Float32Array(box.attributes.position!.count * 4), 4),
    );
    const root = new THREE.Group();
    root.add(new THREE.Mesh(box, tinted));
    const [part] = prepareAsset(root).parts;

    expect(Object.keys(part!.geometry.attributes).sort()).toEqual(["normal", "position", "uv"]);
    expect(part!.material).toBe(tinted);
    expect(tinted.vertexColors).toBe(false);
  });

  it("splits a mesh that carries several materials by its groups", () => {
    const red = new THREE.MeshStandardMaterial({ name: "red" });
    const blue = new THREE.MeshStandardMaterial({ name: "blue" });
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), [red, blue, red, blue, red, blue]));
    const asset = prepareAsset(root);

    expect(asset.parts.map((part) => part.material)).toEqual([red, blue]);
    expect(asset.parts.map((part) => part.geometry.getAttribute("position").count / 3)).toEqual([6, 6]);
  });

  it("has no parts when the glTF carries no mesh", () => {
    expect(prepareAsset(new THREE.Group())).toEqual({ parts: [], triangles: 0, size: [0, 0, 0] });
  });
});

describe("placing a model in a scene", () => {
  const doc = loadScene(
    JSON.parse(readFileSync(new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url), "utf8")) as unknown,
  ).document;
  const chairs = doc.subject.placements.filter((p) => p.asset === "polyhaven/ArmChair_01").map((p) => p.id);

  const chairAsset = (): AssetGeometry => prepareAsset(twoMaterialModel().root);

  const meshesOf = (object: THREE.Object3D | undefined): THREE.Mesh[] =>
    (object?.children ?? []).filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh === true);

  it("makes one mesh per part, with the part's material, under a group named for the placement", () => {
    const asset = chairAsset();
    const scene = generateScene(doc, { assets: assetSourceFrom(new Map([["polyhaven/ArmChair_01", asset]])) });
    const group = scene.subject.getObjectByName(`placement:${chairs[0]}`);

    expect(group).toBeInstanceOf(THREE.Group);
    const meshes = meshesOf(group);
    expect(meshes.map((mesh) => mesh.name)).toEqual([`placement:${chairs[0]}:0`, `placement:${chairs[0]}:1`]);
    expect(meshes.map((mesh) => mesh.material)).toEqual(asset.parts.map((part) => part.material));
    expect(meshes.every((mesh) => mesh.castShadow && mesh.receiveShadow)).toBe(true);
    expect(meshes.map((mesh) => mesh.geometry)).not.toContain(asset.parts[0]!.geometry);
    scene.dispose();
  });

  it("shares one model's materials between its placements", () => {
    const asset = chairAsset();
    const scene = generateScene(doc, { assets: assetSourceFrom(new Map([["polyhaven/ArmChair_01", asset]])) });
    const [first, second] = chairs.map((id) => meshesOf(scene.subject.getObjectByName(`placement:${id}`)));

    expect(chairs).toHaveLength(2);
    expect(first!.map((mesh) => mesh.material)).toEqual(second!.map((mesh) => mesh.material));
    expect(first![0]!.material).toBe(second![0]!.material);
    scene.dispose();
  });

  it("counts each part in the subject's stats", () => {
    const asset = chairAsset();
    const without = generateScene(doc);
    const scene = generateScene(doc, { assets: assetSourceFrom(new Map([["polyhaven/ArmChair_01", asset]])) });

    expect(scene.stats.subject.meshes).toBe(without.stats.subject.meshes + chairs.length);
    without.dispose();
    scene.dispose();
  });

  it("leaves the asset's materials and geometry alive when the scene is disposed", () => {
    const asset = chairAsset();
    const disposed: string[] = [];
    for (const part of asset.parts) {
      part.material.addEventListener("dispose", () => disposed.push(`material:${part.material.name}`));
      part.geometry.addEventListener("dispose", () => disposed.push("geometry"));
    }
    const scene = generateScene(doc, { assets: assetSourceFrom(new Map([["polyhaven/ArmChair_01", asset]])) });
    const clones = meshesOf(scene.subject.getObjectByName(`placement:${chairs[0]}`)).map((mesh) => mesh.geometry);
    const clonesDisposed: boolean[] = clones.map(() => false);
    clones.forEach((geometry, i) => geometry.addEventListener("dispose", () => (clonesDisposed[i] = true)));
    scene.dispose();

    expect(disposed).toEqual([]);
    expect(clonesDisposed).toEqual([true, true]);
  });

  it("keeps the proxy chair in the terrain's material when the model is not loaded", () => {
    const scene = generateScene(doc);
    const proxy = scene.subject.getObjectByName(`placement:${chairs[0]}`) as THREE.Mesh;
    const terrain = scene.context.getObjectByName("terrain") as THREE.Mesh;

    expect(proxy.isMesh).toBe(true);
    expect(proxy.children).toEqual([]);
    expect(proxy.material).toBe(terrain.material);
    scene.dispose();
  });
});
