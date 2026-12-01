import * as THREE from "three";

export function ensureStandardAttributes(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  if (position === undefined) return geometry;

  if (geometry.getAttribute("normal") === undefined) geometry.computeVertexNormals();
  if (geometry.getAttribute("uv") === undefined) {
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(position.count * 2), 2));
  }
  return geometry;
}

export const REQUIRED_ATTRIBUTES = ["position", "normal", "uv"] as const;

export const hasStandardAttributes = (geometry: THREE.BufferGeometry): boolean =>
  REQUIRED_ATTRIBUTES.every((name) => geometry.getAttribute(name) !== undefined);
