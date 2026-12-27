import { createRequire } from "node:module";
import * as THREE from "three";
import * as pathtracer from "three-gpu-pathtracer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { disposeRenderScene, disposeUniformValues, emptyTextureArrays } from "../src/engine/PathTracer.js";

const PhysicalPathTracingMaterial = (
  pathtracer as unknown as { PhysicalPathTracingMaterial: new () => THREE.ShaderMaterial }
).PhysicalPathTracingMaterial;

/** Under Node the path tracer comes as CommonJS, with the CommonJS build of `three` and its classes. */
const { RenderTarget } = createRequire(import.meta.url)("three") as typeof THREE;

type Freed = { addEventListener: (type: "dispose", listener: () => void) => void };

/** `three` frees what it made for an object when that object says "dispose", so this counts what would be freed. */
const watch = (object: unknown): { times: number } => {
  const seen = { times: 0 };
  (object as Freed).addEventListener("dispose", () => {
    seen.times += 1;
  });
  return seen;
};

const uniform = (material: THREE.ShaderMaterial, name: string): Record<string, unknown> =>
  material.uniforms[name]!.value as Record<string, unknown>;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("what a finished render frees of the path tracer's material", () => {
  /** The renderer as the arrays use it when they have nothing to draw. */
  const renderer = {
    toneMapping: THREE.NoToneMapping,
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    getClearAlpha: () => 1,
    getClearColor: () => undefined,
    setClearColor: () => undefined,
  } as unknown as THREE.WebGLRenderer;

  it("frees the scene's texture array through the render target it belongs to", () => {
    const material = new PhysicalPathTracingMaterial();
    const array = uniform(material, "textures") as { setTextures: (...args: unknown[]) => void };
    array.setTextures(renderer, [], 1024, 1024);
    const freed: unknown[] = [];
    vi.spyOn(RenderTarget.prototype, "dispose").mockImplementation(function (this: THREE.RenderTarget) {
      freed.push(this.texture);
    });

    disposeUniformValues(material);
    expect(freed).toEqual([]);

    emptyTextureArrays(renderer, material);
    expect(freed.filter((texture) => texture === array)).toHaveLength(1);
  });

  it("frees the lights' texture, which sits in a uniform without a dispose of its own", () => {
    const material = new PhysicalPathTracingMaterial();
    const lights = uniform(material, "lights");
    expect("dispose" in lights).toBe(false);
    const texture = watch(lights.tex);
    disposeUniformValues(material);
    expect(texture.times).toBe(1);
  });

  it("skips what the library no longer has, and frees the rest", () => {
    const last = new THREE.Texture();
    let emptied = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        gone: { value: undefined },
        none: { value: null },
        count: { value: 3 },
        noTexture: { value: { tex: undefined, setTextures: null } },
        otherwise: { value: { tex: {} } },
        array: { value: { setTextures: () => (emptied += 1) } },
        last: { value: last },
      },
    });
    const freed = watch(last);
    expect(disposeUniformValues(material)).toBe(1);
    expect(freed.times).toBe(1);
    emptyTextureArrays(renderer, material);
    expect(emptied).toBe(1);
  });
});

describe("what a finished render frees of the scene it drew", () => {
  const sunWithMap = (from?: THREE.DirectionalLight): THREE.DirectionalLight => {
    const sun = from?.clone() ?? new THREE.DirectionalLight();
    sun.shadow.map = new THREE.WebGLRenderTarget(4, 4);
    return sun;
  };

  it("frees the shadow map of the copied sun, and leaves the viewport's own", () => {
    const viewport = sunWithMap();
    const copy = sunWithMap(viewport);
    const [kept, freed] = [watch(viewport.shadow.map), watch(copy.shadow.map)];
    const scene = new THREE.Scene();
    scene.add(copy, copy.target);

    disposeRenderScene(scene);

    expect(freed.times).toBe(1);
    expect(kept.times).toBe(0);
    expect(scene.children).toEqual([]);
  });

  it("frees the instances, and leaves the geometry and the material that the viewport shares", () => {
    const [geometry, material] = [new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()];
    const hedge = new THREE.InstancedMesh(geometry, material, 2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Group().add(hedge));
    const [instances, shared] = [watch(hedge), [watch(geometry), watch(material)]];

    disposeRenderScene(scene);

    expect(instances.times).toBe(1);
    expect(shared.map((seen) => seen.times)).toEqual([0, 0]);
  });
});
