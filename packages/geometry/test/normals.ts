import * as THREE from "three";

export interface Face {
  normal: THREE.Vector3;
  centroid: THREE.Vector3;
  declared: THREE.Vector3 | null;
}

export function faces(geometry: THREE.BufferGeometry): Face[] {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const index = geometry.index;
  const count = index === null ? position.count : index.count;

  const out: Face[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();

  for (let t = 0; t < count / 3; t++) {
    const at = (k: number) => (index === null ? t * 3 + k : index.getX(t * 3 + k));
    const [i0, i1, i2] = [at(0), at(1), at(2)];
    a.fromBufferAttribute(position, i0);
    b.fromBufferAttribute(position, i1);
    c.fromBufferAttribute(position, i2);

    const normalOf = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (normalOf.lengthSq() < 1e-18) continue;

    out.push({
      normal: normalOf.normalize(),
      centroid: new THREE.Vector3()
        .add(a)
        .add(b)
        .add(c)
        .multiplyScalar(1 / 3),
      declared:
        normal === undefined
          ? null
          : new THREE.Vector3(
              (normal.getX(i0) + normal.getX(i1) + normal.getX(i2)) / 3,
              (normal.getY(i0) + normal.getY(i1) + normal.getY(i2)) / 3,
              (normal.getZ(i0) + normal.getZ(i1) + normal.getZ(i2)) / 3,
            ),
    });
  }
  return out;
}

export function downwardFaces(geometry: THREE.BufferGeometry): number[] {
  return faces(geometry)
    .map((f) => f.normal.y)
    .filter((ny) => ny <= 0);
}

export function inwardFaces(geometry: THREE.BufferGeometry): number[] {
  geometry.computeBoundingBox();
  const centre = new THREE.Vector3();
  geometry.boundingBox?.getCenter(centre);

  const out: number[] = [];
  for (const [i, face] of faces(geometry).entries()) {
    const outward = new THREE.Vector3().subVectors(face.centroid, centre);
    if (outward.lengthSq() < 1e-12) continue;
    if (face.normal.dot(outward.normalize()) <= 0) out.push(i);
  }
  return out;
}

export function normalsAgainstWinding(geometry: THREE.BufferGeometry): number[] {
  const out: number[] = [];
  for (const [i, face] of faces(geometry).entries()) {
    if (face.declared === null) continue;
    if (face.declared.lengthSq() < 1e-12) continue;
    if (face.normal.dot(face.declared.clone().normalize()) <= 0) out.push(i);
  }
  return out;
}

export function slopes(geometry: THREE.BufferGeometry): number[] {
  return faces(geometry)
    .map((f) => f.normal.y)
    .filter((ny) => Math.abs(ny) >= 0.1 && Math.abs(ny) <= 0.95);
}
