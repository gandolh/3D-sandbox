import { WEIGHT } from "@solstice/drawing";
import * as THREE from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

/**
 * How the live viewport draws the scene.
 *
 * A view setting, not scene data: it is never written into the scene document, and a render draws the scene as
 * saved whatever the viewport shows. The store keeps it on the device.
 */
export const VIEW_MODES = ["current", "no-roofs", "blueprint"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];
export const DEFAULT_VIEW_MODE: ViewMode = "current";

export const isViewMode = (value: unknown): value is ViewMode => VIEW_MODES.some((mode) => mode === value);

/**
 * The blueprint: a deep blue ground, flat fills a step lighter, white linework at the model's creases.
 *
 * Colours are sRGB hex, as three reads them. The ground is the background and the terrain alike, so the sheet is
 * one colour and everything standing on it is a step lighter.
 */
export const BLUEPRINT = {
  ground: 0x153b6b,
  fill: 0x22528c,
  line: 0xffffff,
  /** A crease sharper than this many degrees between two faces is drawn. A wall's corner is; a curve's facets are not. */
  edgeAngle: 30,
} as const;

/** The name the edge lines carry, with no colon, so the engine's `<kind>:<id>` lookups never take one for a part. */
const EDGES_NAME = "blueprint-edges";

/**
 * Sheet millimetres to screen pixels, on the plan view's own scale: doubled, and never under 0.6 px. The 3D
 * blueprint keeps the plan's hierarchy, so the building's lines are the heaviest in both.
 */
const px = (mm: number): number => Math.max(0.6, mm * 2);

/**
 * The pen a mesh's edges are drawn with, from the generator's name for it (`wall:W-01`, `terrain`).
 *
 * The building's own parts take the plan's heaviest pen, the things placed in and around it the next, and the
 * site's context the finest, so the house reads first, as it does on the plan.
 */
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

/** Is this one of the generator's roofs? Each is attached as `roof:<id>`. */
const isRoof = (object: THREE.Object3D): boolean => object.name.startsWith("roof:");

/**
 * An alpha-tested surface with a map: a tree impostor, whose shape is the map's alpha. It keeps its outline in a
 * blueprint and loses its picture.
 */
const isCutOut = (material: THREE.Material): material is THREE.MeshStandardMaterial =>
  material.alphaTest > 0 && (material as THREE.MeshStandardMaterial).map instanceof THREE.Texture;

/**
 * Draws one generated scene in a view mode, and undoes it exactly.
 *
 * Everything it changes it records first: each mesh's material, each roof's visibility. Everything it makes (the
 * edge geometries, the fills, the line materials) it owns and disposes in `clear`, so switching modes any number of
 * times leaves the GPU where it started.
 *
 * - **No roofs** hides every `roof:*` mesh and nothing else.
 * - **Blueprint** gives every mesh a flat, unlit fill and the solids white edges at their creases. Instanced meshes
 *   (scatter proxies, a climber's leaves) and cut-out impostors are foliage: filled, with no linework, because the
 *   edges of a thousand leaf cards are noise, not a drawing. The engine hides the lights and the sky.
 */
export class ViewModeLayer {
  private readonly hidden: { object: THREE.Object3D; visible: boolean }[] = [];
  private readonly swapped: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  private readonly lines: LineSegments2[] = [];
  /** The fills and pens this layer made, by what makes them differ. */
  private readonly materials = new Map<string, THREE.Material>();

  /** Draw `root` in `mode`, after undoing whatever the layer did before. */
  apply(root: THREE.Object3D, mode: ViewMode): void {
    this.clear();
    if (mode === "no-roofs") this.hideRoofs(root);
    if (mode === "blueprint") this.blueprint(root);
  }

  /** Put every original back, and dispose every geometry and material the layer made. */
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
    // Collected before any line is added: a `LineSegments2` is a mesh too.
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

  /** A flat, unlit fill that keeps the original's sidedness, and an impostor's outline. */
  private fill(original: THREE.Material, ground: boolean): THREE.Material {
    const colour = ground ? BLUEPRINT.ground : BLUEPRINT.fill;
    const cutOut = isCutOut(original) ? original.map : null;
    const key = `fill:${String(colour)}:${String(original.side)}:${cutOut?.uuid ?? ""}`;
    const found = this.materials.get(key);
    if (found !== undefined) return found;

    const material = new THREE.MeshBasicMaterial({
      color: colour,
      side: original.side,
      // Exact colours: tone mapping would grade the blue.
      toneMapped: false,
      // Pushed back a little, so an edge lying on its own face is drawn over it rather than fighting it.
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    if (cutOut !== null) {
      // The map is read for its alpha only, so an impostor is a flat silhouette rather than a photograph.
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
    // Read into the line geometry, never uploaded itself.
    const segments = new LineSegmentsGeometry().fromEdgesGeometry(edges);
    edges.dispose();
    if (segments.instanceCount === 0) {
      segments.dispose();
      return;
    }
    const line = new LineSegments2(segments, this.pen(edgeWeight(mesh.name)));
    line.name = EDGES_NAME;
    // Picking goes to the mesh underneath; a line is never what was clicked.
    line.raycast = () => undefined;
    mesh.add(line);
    this.lines.push(line);
  }

  /** One line material per weight. Its width is in CSS pixels: `LineSegments2` reads the viewport before each draw. */
  private pen(weight: number): LineMaterial {
    const key = `pen:${String(weight)}`;
    const found = this.materials.get(key);
    if (found instanceof LineMaterial) return found;
    const material = new LineMaterial({ color: BLUEPRINT.line, linewidth: px(weight), toneMapped: false });
    this.materials.set(key, material);
    return material;
  }
}
