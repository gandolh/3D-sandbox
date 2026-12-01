import * as THREE from "three";
import type { ImpostorAsset } from "./context/impostor.js";

export interface AssetGeometry {
  geometry: THREE.BufferGeometry;
  triangles: number;
  size: [number, number, number];
}

export interface AssetSource {
  get(id: string): AssetGeometry | undefined;
  impostor?(id: string): ImpostorAsset | undefined;
}

export function prepareAsset(object: THREE.Object3D): AssetGeometry {
  object.updateWorldMatrix(true, true);

  const parts: THREE.BufferGeometry[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh !== true || mesh.geometry === undefined) return;
    const clone = mesh.geometry.clone();
    clone.applyMatrix4(mesh.matrixWorld);
    parts.push(clone);
  });

  if (parts.length === 0) {
    return { geometry: new THREE.BufferGeometry(), triangles: 0, size: [0, 0, 0] };
  }

  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();

  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const size = new THREE.Vector3();
  box.getSize(size);

  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);

  const position = geometry.getAttribute("position");
  const triangles = position === undefined ? 0 : (geometry.index === null ? position.count : geometry.index.count) / 3;

  return { geometry, triangles, size: [size.x, size.y, size.z] };
}

function mergeGeometries(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (const part of parts) {
    const src = part.index === null ? part : part.toNonIndexed();
    const p = src.getAttribute("position");
    const n = src.getAttribute("normal");
    const t = src.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n?.getX(i) ?? 0, n?.getY(i) ?? 1, n?.getZ(i) ?? 0);
      uvs.push(t?.getX(i) ?? 0, t?.getY(i) ?? 0);
    }
    if (src !== part) src.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return out;
}

export function assetSourceFrom(entries: ReadonlyMap<string, AssetGeometry>): AssetSource {
  return { get: (id) => entries.get(id) };
}

export interface MaterialMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
}

export interface MaterialSource {
  maps(materialId: string): MaterialMaps | undefined;
}
