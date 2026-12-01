import { itemAt } from "@solstice/schema";
import * as THREE from "three";
import type { ScatterInstance } from "./scatter.js";

export interface ImpostorAsset {
  texture: THREE.Texture;
  angles: number;
  size: readonly [number, number, number];
}

export function buildImpostorGeometry(
  instances: readonly ScatterInstance[],
  impostor: ImpostorAsset,
  height: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const [sx, sy, sz] = impostor.size;

  const cell = Math.max(sx, sy, sz);

  const width = Math.max(sx, sz);

  const uInset = cell === 0 ? 0 : (1 - width / cell) / 2;
  const v0 = cell === 0 ? 0 : 0.5 - sy / cell / 2;
  const v1 = cell === 0 ? 1 : 0.5 + sy / cell / 2;

  const aspect = sy === 0 ? 1 : width / sy;

  const slice = (degrees: number): number => {
    const step = 360 / impostor.angles;
    return ((Math.round(degrees / step) % impostor.angles) + impostor.angles) % impostor.angles;
  };

  for (const instance of instances) {
    const h = height * instance.scale;
    const w = h * aspect;
    const [x, , z] = instance.position;

    for (const plane of [0, 90]) {
      const uIndex = slice(instance.rotationY + plane);
      const cellU0 = uIndex / impostor.angles;
      const cellU1 = (uIndex + 1) / impostor.angles;
      const u0 = cellU0 + (cellU1 - cellU0) * uInset;
      const u1 = cellU1 - (cellU1 - cellU0) * uInset;

      const angle = THREE.MathUtils.degToRad(instance.rotationY + plane);
      const dx = Math.cos(angle);
      const dz = -Math.sin(angle);

      const corners: [number, number, number][] = [
        [x - (dx * w) / 2, 0, z - (dz * w) / 2],
        [x + (dx * w) / 2, 0, z + (dz * w) / 2],
        [x + (dx * w) / 2, h, z + (dz * w) / 2],
        [x - (dx * w) / 2, h, z - (dz * w) / 2],
      ];
      const uv: [number, number][] = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ];

      const nx = Math.sin(angle);
      const nz = Math.cos(angle);

      for (const corner of [0, 1, 2, 0, 2, 3]) {
        positions.push(...itemAt(corners, corner));
        normals.push(nx, 0, nz);
        uvs.push(...itemAt(uv, corner));
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

export function impostorMaterial(impostor: ImpostorAsset): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: impostor.texture,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 1,
    metalness: 0,
  });
}
