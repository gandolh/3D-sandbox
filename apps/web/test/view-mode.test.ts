import { WEIGHT } from "@solstice/drawing";
import { generateScene, type GeneratedScene } from "@solstice/geometry";
import { SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BLUEPRINT, edgeWeight, isViewMode, VIEW_MODES, ViewModeLayer } from "../src/engine/viewMode.js";
import { SCENES } from "../src/scenes.js";

const generated: GeneratedScene[] = [];
const generate = (id: string): GeneratedScene => {
  const scene = SCENES.find((s) => s.id === id);
  if (scene === undefined) throw new Error(`No bundled scene "${id}"`);
  const result = generateScene(SceneDocument.parse(scene.json));
  generated.push(result);
  return result;
};
afterEach(() => {
  for (const scene of generated.splice(0)) scene.dispose();
});

const meshesIn = (root: THREE.Object3D): THREE.Mesh[] => {
  const found: THREE.Mesh[] = [];
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh === true && !(object instanceof LineSegments2)) found.push(object as THREE.Mesh);
  });
  return found;
};
const linesIn = (root: THREE.Object3D): LineSegments2[] => {
  const found: LineSegments2[] = [];
  root.traverse((object) => {
    if (object instanceof LineSegments2) found.push(object);
  });
  return found;
};
const materialsOf = (mesh: THREE.Mesh): THREE.Material[] =>
  Array.isArray(mesh.material) ? mesh.material : [mesh.material];

/** What a scene looks like with no mode applied: every mesh's material and visibility, and every child list. */
const snapshot = (root: THREE.Object3D) => {
  const objects: THREE.Object3D[] = [];
  root.traverse((object) => objects.push(object));
  return objects.map((object) => ({
    object,
    visible: object.visible,
    material: (object as THREE.Mesh).material,
    children: [...object.children],
  }));
};
const expectRestored = (root: THREE.Object3D, before: ReturnType<typeof snapshot>): void => {
  const after = snapshot(root);
  expect(after).toHaveLength(before.length);
  after.forEach((entry, i) => {
    const was = before[i];
    expect(entry.object).toBe(was?.object);
    expect(entry.visible).toBe(was?.visible);
    expect(entry.material).toBe(was?.material);
    expect(entry.children).toEqual(was?.children);
  });
};

/** Counts every geometry and material the layer made while in a blueprint, and how many were disposed. */
function trackMade(root: THREE.Object3D, original: ReadonlySet<THREE.Material>) {
  const made = new Set<THREE.BufferGeometry | THREE.Material>();
  let disposed = 0;
  const track = (item: THREE.BufferGeometry | THREE.Material): void => {
    if (made.has(item)) return;
    made.add(item);
    item.addEventListener("dispose", () => {
      disposed += 1;
    });
  };
  return {
    collect(): void {
      for (const line of linesIn(root)) {
        track(line.geometry);
        track(line.material);
      }
      for (const mesh of meshesIn(root)) {
        for (const material of materialsOf(mesh)) if (!original.has(material)) track(material);
      }
    },
    get made(): number {
      return made.size;
    },
    get disposed(): number {
      return disposed;
    },
  };
}

describe("the view modes", () => {
  it("are Current, No roofs and Blueprint, and nothing else reads as one", () => {
    expect(VIEW_MODES).toEqual(["current", "no-roofs", "blueprint"]);
    for (const mode of VIEW_MODES) expect(isViewMode(mode)).toBe(true);
    for (const value of ["", "Current", "roofless", null, undefined, 1]) expect(isViewMode(value)).toBe(false);
  });

  it("draws the building with the plan's heaviest pen, what stands around it lighter, the site finest", () => {
    expect(edgeWeight("wall:W-01")).toBe(WEIGHT.cut);
    expect(edgeWeight("slab:S-01")).toBe(WEIGHT.cut);
    expect(edgeWeight("roof:R-01")).toBe(WEIGHT.cut);
    expect(edgeWeight("placement:P-01")).toBe(WEIGHT.seen);
    expect(edgeWeight("run:H-01")).toBe(WEIGHT.seen);
    expect(edgeWeight("mass:M-01")).toBe(WEIGHT.fine);
    expect(edgeWeight("terrain")).toBe(WEIGHT.fine);
  });
});

describe.each(SCENES.map((scene) => [scene.id] as const))("%s", (id) => {
  it("Current changes nothing", () => {
    const { root } = generate(id);
    const before = snapshot(root);
    new ViewModeLayer().apply(root, "current");
    expect(linesIn(root)).toEqual([]);
    expectRestored(root, before);
  });

  it("No roofs hides every roof and nothing else, and Current brings them back", () => {
    const { root } = generate(id);
    const before = snapshot(root);
    const roofs = meshesIn(root).filter((mesh) => mesh.name.startsWith("roof:"));
    expect(roofs.length).toBeGreaterThan(0);

    const layer = new ViewModeLayer();
    layer.apply(root, "no-roofs");
    const hidden = snapshot(root).filter((entry) => !entry.visible);
    expect(hidden.map((entry) => entry.object)).toEqual(roofs);
    // Nothing else moved: same materials, same children.
    snapshot(root).forEach((entry, i) => {
      expect(entry.material).toBe(before[i]?.material);
      expect(entry.children).toEqual(before[i]?.children);
    });

    layer.apply(root, "current");
    expectRestored(root, before);
  });

  it("Blueprint fills every surface flat, unlit and blue, and draws white edges on the solids", () => {
    const { root } = generate(id);
    const meshes = meshesIn(root);
    const layer = new ViewModeLayer();
    layer.apply(root, "blueprint");

    for (const mesh of meshes) {
      for (const material of materialsOf(mesh)) {
        expect(material).toBeInstanceOf(THREE.MeshBasicMaterial);
        const basic = material as THREE.MeshBasicMaterial;
        expect(basic.toneMapped).toBe(false);
        expect(basic.color.getHex()).toBe(mesh.name === "terrain" ? BLUEPRINT.ground : BLUEPRINT.fill);
      }
    }

    const lines = linesIn(root);
    const walls = meshes.filter((mesh) => mesh.name.startsWith("wall:"));
    expect(walls.length).toBeGreaterThan(0);
    for (const wall of walls) {
      const edges = wall.children.filter((child) => child instanceof LineSegments2);
      expect(edges).toHaveLength(1);
      expect(edges[0]?.material.color.getHex()).toBe(BLUEPRINT.line);
      expect(edges[0]?.material.linewidth).toBeGreaterThan(1);
    }
    // Foliage is filled and never outlined.
    for (const mesh of meshes) {
      if ((mesh as THREE.InstancedMesh).isInstancedMesh === true) {
        expect(mesh.children.some((child) => child instanceof LineSegments2)).toBe(false);
      }
    }
    // A line is never what a click picks, and never what an id lookup finds.
    for (const line of lines) {
      expect(line.name.includes(":")).toBe(false);
      const hits: THREE.Intersection[] = [];
      line.raycast(new THREE.Raycaster(), hits);
      expect(hits).toEqual([]);
    }
    layer.clear();
  });

  it("switching back restores every material, roof and child exactly, and disposes all it made", () => {
    const { root } = generate(id);
    const before = snapshot(root);
    const originals = new Set(meshesIn(root).flatMap(materialsOf));
    const spies = [...originals].map((material) => vi.spyOn(material, "dispose"));
    const made = trackMade(root, originals);
    const layer = new ViewModeLayer();

    // Fifty switches, as many times through each mode.
    const modes = ["blueprint", "no-roofs", "current", "blueprint", "blueprint"] as const;
    for (let i = 0; i < 50; i++) {
      layer.apply(root, modes[i % modes.length] ?? "current");
      made.collect();
    }
    layer.apply(root, "current");

    expectRestored(root, before);
    expect(made.made).toBeGreaterThan(0);
    expect(made.disposed).toBe(made.made);
    // The scene's own materials are the generator's to free, never the layer's.
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});

describe("a cut-out impostor", () => {
  it("keeps its outline as a flat silhouette, takes no edges, and keeps its texture", () => {
    const texture = new THREE.Texture();
    const disposeTexture = vi.spyOn(texture, "dispose");
    const original = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
    const tree: THREE.Mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 4), original);
    tree.name = "scatter:F-01:tree";
    const root = new THREE.Group().add(tree);

    const layer = new ViewModeLayer();
    layer.apply(root, "blueprint");
    const fill = tree.material as THREE.MeshBasicMaterial;
    expect(fill).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(fill.map).toBe(texture);
    expect(fill.alphaTest).toBe(0.5);
    expect(fill.side).toBe(THREE.DoubleSide);
    expect(fill.customProgramCacheKey()).toBe("blueprint-silhouette");
    expect(tree.children).toEqual([]);

    // The patched shader keeps the map's alpha and drops its colour.
    const shader = {
      fragmentShader: "void main() {\n#include <map_fragment>\n}",
    } as THREE.WebGLProgramParametersWithUniforms;
    fill.onBeforeCompile(shader, undefined as never);
    expect(shader.fragmentShader).not.toContain("#include <map_fragment>");
    expect(shader.fragmentShader).toContain("diffuseColor.a *= texture2D( map, vMapUv ).a;");

    layer.clear();
    expect(tree.material).toBe(original);
    expect(disposeTexture).not.toHaveBeenCalled();
  });
});
