import type { Material, SceneDocument } from "@solstice/schema";
import * as THREE from "three";
import type { MaterialMaps, MaterialSource } from "./assets.js";

const FALLBACK_COLOUR = "#9A958C";

export type MaterialTable = Map<string, THREE.MeshStandardMaterial>;

export function buildMaterials(doc: SceneDocument, maps?: MaterialSource): MaterialTable {
  const table: MaterialTable = new Map();
  for (const [id, definition] of Object.entries(doc.materials)) {
    table.set(id, toThreeMaterial(id, definition, maps?.maps(id)));
  }
  return table;
}

function toThreeMaterial(
  id: string,
  definition: Material,
  loaded: MaterialMaps | undefined,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(loaded?.map === undefined ? (definition.baseColor ?? FALLBACK_COLOUR) : "#ffffff"),
    roughness: definition.roughness ?? 0.85,
    metalness: definition.metalness ?? 0,
  });
  if (loaded !== undefined) {
    if (loaded.map !== undefined) material.map = loaded.map;
    if (loaded.normalMap !== undefined) material.normalMap = loaded.normalMap;
    if (loaded.roughnessMap !== undefined) material.roughnessMap = loaded.roughnessMap;
    if (loaded.metalnessMap !== undefined) material.metalnessMap = loaded.metalnessMap;
    if (loaded.aoMap !== undefined) material.aoMap = loaded.aoMap;
  }
  material.name = id;
  return material;
}

export function resolveMaterial(table: MaterialTable, id: string): THREE.MeshStandardMaterial {
  const found = table.get(id);
  if (found !== undefined) return found;
  const fallback = new THREE.MeshStandardMaterial({ color: new THREE.Color(FALLBACK_COLOUR) });
  fallback.name = `missing:${id}`;
  table.set(id, fallback);
  return fallback;
}
