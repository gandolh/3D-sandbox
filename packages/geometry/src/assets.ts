import * as THREE from "three";
import type { ImpostorAsset } from "./context/impostor.js";

export interface AssetPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  glazing?: true;
}

const GLAZING_OPACITY = 0.1;

const ALPHALESS_MAPS: ReadonlySet<string> = new Set(["image/jpeg", "image/jpg"]);

function isBlendWithoutAlpha(material: THREE.Material): boolean {
  if (!(material instanceof THREE.MeshStandardMaterial)) return false;
  if (!material.transparent || material.depthWrite || material.opacity < 1) return false;
  if (material.alphaMap !== null) return false;
  if (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) return false;
  const map = material.map;
  return map === null || ALPHALESS_MAPS.has(String(map.userData.mimeType));
}

export interface AssetGeometry {
  parts: AssetPart[];
  triangles: number;
  size: [number, number, number];
}

export interface AssetSource {
  get(id: string): AssetGeometry | undefined;
  impostor?(id: string): ImpostorAsset | undefined;
}

interface Piece {
  geometry: THREE.BufferGeometry;
  start: number;
  count: number;
}

function piecesOf(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
): { piece: Piece; material: THREE.Material }[] {
  if (!Array.isArray(material)) return [{ piece: { geometry, start: 0, count: Infinity }, material }];
  return geometry.groups.flatMap((group) => {
    const chosen = material[group.materialIndex ?? 0];
    return chosen === undefined
      ? []
      : [{ piece: { geometry, start: group.start, count: group.count }, material: chosen }];
  });
}

export function prepareAsset(object: THREE.Object3D): AssetGeometry {
  object.updateWorldMatrix(true, true);

  const byMaterial = new Map<THREE.Material, Piece[]>();
  const cloned: THREE.BufferGeometry[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh !== true || mesh.geometry === undefined) return;
    const clone = mesh.geometry.clone();
    clone.applyMatrix4(mesh.matrixWorld);
    cloned.push(clone);
    for (const { piece, material } of piecesOf(clone, mesh.material)) {
      const pieces = byMaterial.get(material);
      if (pieces === undefined) byMaterial.set(material, [piece]);
      else pieces.push(piece);
    }
  });

  const parts: AssetPart[] = [];
  for (const [material, pieces] of byMaterial) {
    const geometry = mergePieces(pieces);
    if (geometry.getAttribute("position").count === 0) {
      geometry.dispose();
      continue;
    }
    material.vertexColors = false;
    if (isBlendWithoutAlpha(material)) {
      material.opacity = GLAZING_OPACITY;
      parts.push({ geometry, material, glazing: true });
    } else {
      parts.push({ geometry, material });
    }
  }
  for (const clone of cloned) clone.dispose();

  if (parts.length === 0) return { parts: [], triangles: 0, size: [0, 0, 0] };

  const box = new THREE.Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox !== null) box.union(part.geometry.boundingBox);
  }
  const size = new THREE.Vector3();
  box.getSize(size);

  let triangles = 0;
  for (const part of parts) {
    part.geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    triangles += part.geometry.getAttribute("position").count / 3;
  }

  return { parts, triangles, size: [size.x, size.y, size.z] };
}

function mergePieces(pieces: readonly Piece[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (const piece of pieces) {
    const src = piece.geometry.index === null ? piece.geometry : piece.geometry.toNonIndexed();
    const p = src.getAttribute("position");
    const n = src.getAttribute("normal");
    const t = src.getAttribute("uv");
    const end = Math.min(p.count, piece.start + piece.count);
    for (let i = piece.start; i < end; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n?.getX(i) ?? 0, n?.getY(i) ?? 1, n?.getZ(i) ?? 0);
      uvs.push(t?.getX(i) ?? 0, t?.getY(i) ?? 0);
    }
    if (src !== piece.geometry) src.dispose();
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
