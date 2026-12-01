import { WEIGHT } from "@solstice/drawing";
import * as THREE from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

export const VIEW_MODES = ["current", "no-roofs", "blueprint"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];
export const DEFAULT_VIEW_MODE: ViewMode = "current";

export const isViewMode = (value: unknown): value is ViewMode => VIEW_MODES.some((mode) => mode === value);

export const BLUEPRINT = {
  ground: 0x153b6b,
  fill: 0x22528c,
  line: 0xffffff,
  edgeAngle: 30,
} as const;

const EDGES_NAME = "blueprint-edges";

const px = (mm: number): number => Math.max(0.6, mm * 2);

export function edgeWeight(name: string): number {
  switch (name.split(":")[0]) {
    case "wall":
    case "slab":
    case "roof":
      return WEIGHT.cut;
    case "placement":
    case "run":
      return WEIGHT.seen;
    default:
      return WEIGHT.fine;
  }
}

const isRoof = (object: THREE.Object3D): boolean => object.name.startsWith("roof:");

const isCutOut = (material: THREE.Material): material is THREE.MeshStandardMaterial =>
  material.alphaTest > 0 && (material as THREE.MeshStandardMaterial).map instanceof THREE.Texture;

export class ViewModeLayer {
  private readonly hidden: { object: THREE.Object3D; visible: boolean }[] = [];
  private readonly swapped: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  private readonly lines: LineSegments2[] = [];
  private readonly materials = new Map<string, THREE.Material>();

  apply(root: THREE.Object3D, mode: ViewMode): void {
    this.clear();
    if (mode === "no-roofs") this.hideRoofs(root);
    if (mode === "blueprint") this.blueprint(root);
  }

  clear(): void {
    for (const line of this.lines) {
      line.removeFromParent();
      line.geometry.dispose();
    }
    this.lines.length = 0;
    for (const { mesh, material } of this.swapped) mesh.material = material;
    this.swapped.length = 0;
    for (const { object, visible } of this.hidden) object.visible = visible;
    this.hidden.length = 0;
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
  }

  private hideRoofs(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (!isRoof(object)) return;
      this.hidden.push({ object, visible: object.visible });
      object.visible = false;
    });
  }

  private blueprint(root: THREE.Object3D): void {
    const meshes: THREE.Mesh[] = [];
    root.traverse((object) => {
      if ((object as THREE.Mesh).isMesh === true) meshes.push(object as THREE.Mesh);
    });

    for (const mesh of meshes) {
      const original = mesh.material;
      const ground = mesh.name === "terrain";
      this.swapped.push({ mesh, material: original });
      mesh.material = Array.isArray(original)
        ? original.map((material) => this.fill(material, ground))
        : this.fill(original, ground);

      const foliage =
        (mesh as THREE.InstancedMesh).isInstancedMesh === true || (!Array.isArray(original) && isCutOut(original));
      if (!foliage) this.addEdges(mesh);
    }
  }

  private fill(original: THREE.Material, ground: boolean): THREE.Material {
    const colour = ground ? BLUEPRINT.ground : BLUEPRINT.fill;
    const cutOut = isCutOut(original) ? original.map : null;
    const key = `fill:${String(colour)}:${String(original.side)}:${cutOut?.uuid ?? ""}`;
    const found = this.materials.get(key);
    if (found !== undefined) return found;

    const material = new THREE.MeshBasicMaterial({
      color: colour,
      side: original.side,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    if (cutOut !== null) {
      material.map = cutOut;
      material.alphaTest = original.alphaTest;
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          "#ifdef USE_MAP\n\tdiffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif",
        );
      };
      material.customProgramCacheKey = () => "blueprint-silhouette";
    }
    this.materials.set(key, material);
    return material;
  }

  private addEdges(mesh: THREE.Mesh): void {
    const edges = new THREE.EdgesGeometry(mesh.geometry, BLUEPRINT.edgeAngle);
    const segments = new LineSegmentsGeometry().fromEdgesGeometry(edges);
    edges.dispose();
    if (segments.instanceCount === 0) {
      segments.dispose();
      return;
    }
    const line = new LineSegments2(segments, this.pen(edgeWeight(mesh.name)));
    line.name = EDGES_NAME;
    line.raycast = () => undefined;
    mesh.add(line);
    this.lines.push(line);
  }

  private pen(weight: number): LineMaterial {
    const key = `pen:${String(weight)}`;
    const found = this.materials.get(key);
    if (found instanceof LineMaterial) return found;
    const material = new LineMaterial({ color: BLUEPRINT.line, linewidth: px(weight), toneMapped: false });
    this.materials.set(key, material);
    return material;
  }
}
