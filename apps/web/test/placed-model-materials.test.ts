import { assetSourceFrom, generateScene, prepareAsset } from "@solstice/geometry";
import { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PathTracingSceneGenerator } from "three-gpu-pathtracer";
import { describe, expect, it } from "vitest";
import villaJson from "../../../scenes/villa-carpathia.scene.json";

const glb = (json: object, bin: Buffer): ArrayBuffer => {
  const pad = (body: Buffer, fill: number) => Buffer.concat([body, Buffer.alloc((4 - (body.length % 4)) % 4, fill)]);
  const chunk = (body: Buffer, type: string) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(body.length, 0);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, body]);
  };
  const jsonChunk = chunk(pad(Buffer.from(JSON.stringify(json)), 0x20), "JSON");
  const binChunk = chunk(pad(bin, 0), "BIN\0");
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "latin1");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + jsonChunk.length + binChunk.length, 8);
  const all = Buffer.concat([header, jsonChunk, binChunk]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
};

const triangle = (x: number) => [x, 0, 0, x + 1, 0, 0, x, 1, 0];

const sofa = async () => {
  const positions = new Float32Array([...triangle(0), ...triangle(2), ...triangle(4)]);
  const black = new Float32Array(3 * 4);
  const bin = Buffer.concat([Buffer.from(positions.buffer), Buffer.from(black.buffer)]);
  const vec3 = (view: number, x: number) => ({
    bufferView: view,
    componentType: 5126,
    count: 3,
    type: "VEC3",
    min: [x, 0, 0],
    max: [x + 1, 1, 0],
  });
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0, 1, 2] }],
    nodes: [{ mesh: 0 }, { mesh: 1 }, { mesh: 2 }],
    meshes: [
      { primitives: [{ attributes: { POSITION: 0 }, material: 0 }] },
      { primitives: [{ attributes: { POSITION: 1, COLOR_0: 3 }, material: 1 }] },
      { primitives: [{ attributes: { POSITION: 2 }, material: 0 }] },
    ],
    materials: [
      { name: "fabric", pbrMetallicRoughness: { baseColorFactor: [0.6, 0.2, 0.2, 1] } },
      { name: "legs", pbrMetallicRoughness: { baseColorFactor: [0.4, 0.3, 0.2, 1], metallicFactor: 0 } },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [0, 36, 72]
      .map((byteOffset) => ({ buffer: 0, byteOffset, byteLength: 36 }))
      .concat({
        buffer: 0,
        byteOffset: 108,
        byteLength: 48,
      }),
    accessors: [vec3(0, 0), vec3(1, 2), vec3(2, 4), { bufferView: 3, componentType: 5126, count: 3, type: "VEC4" }],
  };
  return (await new GLTFLoader().parseAsync(glb(gltf, bin), "")).scene;
};

const byName = (asset: ReturnType<typeof prepareAsset>, name: string) =>
  asset.parts.find((part) => part.material.name === name)?.material as THREE.MeshStandardMaterial;

describe("a glTF model's materials, from GLTFLoader to the path tracer", () => {
  it("keeps each of the loader's materials as a part, and drops the vertex colours the parts no longer carry", async () => {
    const asset = prepareAsset(await sofa());

    expect(asset.parts.map((part) => part.material.name)).toEqual(["fabric", "legs"]);
    expect(asset.parts.every((part) => part.material instanceof THREE.MeshStandardMaterial)).toBe(true);
    expect(asset.parts.map((part) => part.geometry.getAttribute("position").count / 3)).toEqual([2, 1]);
    expect(byName(asset, "legs").vertexColors).toBe(false);
    expect(asset.size).toEqual([5, 1, 0]);
  });

  it("hands the path tracer each part's material and its maps", async () => {
    const asset = prepareAsset(await sofa());
    const fabric = byName(asset, "fabric");
    const arm = new THREE.Texture();
    fabric.map = new THREE.Texture();
    fabric.normalMap = new THREE.Texture();
    fabric.roughnessMap = arm;
    fabric.metalnessMap = arm;

    const doc = SceneDocument.parse(villaJson);
    const scene = generateScene(doc, {
      includeContext: false,
      includeTerrain: false,
      assets: assetSourceFrom(new Map([["polyhaven/ArmChair_01", asset]])),
    });
    const result = new PathTracingSceneGenerator(scene.root).generate();

    expect(result.materials).toContain(fabric);
    expect(result.materials).toContain(byName(asset, "legs"));
    expect(result.textures).toEqual(expect.arrayContaining([fabric.map, fabric.normalMap, arm]));
    scene.dispose();
  });
});
