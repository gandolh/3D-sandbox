import { readFileSync } from "node:fs";
import { loadScene } from "@solstice/schema";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { assetSourceFrom, generateScene, prepareAsset } from "../src/index.js";

const mapOf = (mimeType: string): THREE.Texture => {
  const texture = new THREE.Texture();
  texture.userData.mimeType = mimeType;
  return texture;
};

const loadedBlend = (extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({
    name: "glass",
    transparent: true,
    depthWrite: false,
    roughness: 0.09,
    map: mapOf("image/jpeg"),
    ...extra,
  });

const framed = (glass: THREE.Material) => {
  const painting = new THREE.MeshStandardMaterial({ name: "artwork", color: 0xc04020 });
  const root = new THREE.Group();
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), painting);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), glass);
  pane.position.z = 0.01;
  root.add(canvas, pane);
  return { root, painting, glass };
};

const glassPart = (glass: THREE.Material) => {
  const asset = prepareAsset(framed(glass).root);
  const part = asset.parts.find((p) => p.material === glass);
  if (part === undefined) throw new Error("the pane has no part");
  return part;
};

describe("blended glass with no alpha source", () => {
  it("draws clear and thin when its colour map is a JPEG", () => {
    const glass = loadedBlend();
    const part = glassPart(glass);

    expect(part.glazing).toBe(true);
    expect(glass.opacity).toBe(0.1);
    expect(glass.transparent).toBe(true);
    expect(glass.depthWrite).toBe(false);
  });

  it("draws clear and thin when it has no colour map", () => {
    const glass = loadedBlend({ map: null });

    expect(glassPart(glass).glazing).toBe(true);
    expect(glass.opacity).toBe(0.1);
  });

  it("leaves the painting behind it as it was", () => {
    const { root, painting } = framed(loadedBlend());
    const asset = prepareAsset(root);
    const canvas = asset.parts.find((p) => p.material === painting);

    expect(canvas?.glazing).toBeUndefined();
    expect(painting.opacity).toBe(1);
    expect(painting.transparent).toBe(false);
  });

  it.each([
    ["a PNG map, which may carry alpha", { map: mapOf("image/png") }],
    ["a WebP map, which may carry alpha", { map: mapOf("image/webp") }],
    ["an opacity below 1", { opacity: 0.5 }],
    ["an alpha map", { alphaMap: new THREE.Texture() }],
    ["no blending", { transparent: false, depthWrite: true }],
  ])("is left as loaded with %s", (_, extra: THREE.MeshStandardMaterialParameters) => {
    const glass = loadedBlend(extra);
    const before = { opacity: glass.opacity, transparent: glass.transparent, depthWrite: glass.depthWrite };

    expect(glassPart(glass).glazing).toBeUndefined();
    expect({ opacity: glass.opacity, transparent: glass.transparent, depthWrite: glass.depthWrite }).toEqual(before);
  });

  it("is left as loaded when it transmits light, since it already draws as glass", () => {
    const glass = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, transmission: 1 });

    expect(glassPart(glass).glazing).toBeUndefined();
    expect(glass.opacity).toBe(1);
  });
});

describe("placing a glazed model", () => {
  const doc = loadScene(
    JSON.parse(readFileSync(new URL("../../../scenes/villa-carpathia.scene.json", import.meta.url), "utf8")) as unknown,
  ).document;
  const placement = doc.subject.placements.find((p) => p.asset === "polyhaven/ArmChair_01");

  it("casts no shadow from the glazing, and the rest of the model still does", () => {
    if (placement === undefined) throw new Error("villa-carpathia has no armchair");
    const { root, painting, glass } = framed(loadedBlend());
    const asset = prepareAsset(root);
    const scene = generateScene(doc, { assets: assetSourceFrom(new Map([[placement.asset, asset]])) });
    const meshes = (scene.subject.getObjectByName(`placement:${placement.id}`)?.children ?? []) as THREE.Mesh[];

    expect(meshes.find((m) => m.material === glass)?.castShadow).toBe(false);
    expect(meshes.find((m) => m.material === painting)?.castShadow).toBe(true);
    expect(meshes.every((m) => m.receiveShadow)).toBe(true);
    scene.dispose();
  });
});
