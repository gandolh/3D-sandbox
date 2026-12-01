import type * as THREE from "three";
import * as pathtracer from "three-gpu-pathtracer";
import { WebGLPathTracer } from "three-gpu-pathtracer";
import { describe, expect, it, vi } from "vitest";
import { disposeUniformValues } from "../src/engine/PathTracer.js";

const PhysicalPathTracingMaterial = (
  pathtracer as unknown as { PhysicalPathTracingMaterial: new () => THREE.ShaderMaterial }
).PhysicalPathTracingMaterial;

type Disposable = { dispose: () => void };

const disposableUniforms = (material: THREE.ShaderMaterial): Disposable[] =>
  Object.values(material.uniforms)
    .map((uniform) => uniform.value as unknown)
    .filter(
      (value): value is Disposable =>
        typeof value === "object" && value !== null && "dispose" in value && typeof value.dispose === "function",
    );

describe("the path tracer's teardown", () => {
  it("holds GPU resources in uniforms that Material.dispose() does not free", () => {
    const material = new PhysicalPathTracingMaterial();
    const disposables = disposableUniforms(material);

    expect(disposables.length).toBe(9);

    const spies = disposables.map((value) => vi.spyOn(value, "dispose"));
    material.dispose();
    // The measurement that justifies the workaround: upstream's own dispose
    // frees the compiled program and *none* of these.
    expect(spies.filter((spy) => spy.mock.calls.length > 0)).toHaveLength(0);

    expect(disposeUniformValues(material)).toBe(9);
    expect(spies.every((spy) => spy.mock.calls.length === 1)).toBe(true);
  });

  it("still needs us to dispose the low-res tracer", () => {
    const source = WebGLPathTracer.prototype.dispose.toString();
    expect(source).toContain("_pathTracer");
    expect(source).not.toContain("_lowResPathTracer");
  });

  it("frees nothing that is shared between materials", () => {
    const a = new PhysicalPathTracingMaterial();
    const b = new PhysicalPathTracingMaterial();
    for (const key of Object.keys(a.uniforms)) {
      const valueA = a.uniforms[key]?.value as unknown;
      if (
        typeof valueA !== "object" ||
        valueA === null ||
        typeof (valueA as { dispose?: unknown }).dispose !== "function"
      ) {
        continue;
      }
      expect([key, valueA === (b.uniforms[key]?.value as unknown)]).toEqual([key, false]);
    }
  });
});
