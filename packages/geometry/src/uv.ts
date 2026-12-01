import * as THREE from "three";

export function boxProjectUv(geometry: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (position === undefined || normal === undefined || tile <= 0) return geometry;

  const source = geometry.index === null ? geometry : geometry.toNonIndexed();
  const p = source.getAttribute("position");
  const n = source.getAttribute("normal");
  const uvs = new Float32Array(p.count * 2);

  for (let i = 0; i < p.count; i += 3) {
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let k = 0; k < 3; k++) {
      nx += n.getX(i + k);
      ny += n.getY(i + k);
      nz += n.getZ(i + k);
    }
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k);
      const y = p.getY(i + k);
      const z = p.getZ(i + k);
      let u: number;
      let v: number;
      if (ay >= ax && ay >= az) {
        u = x;
        v = z;
      } else if (ax >= az) {
        u = z;
        v = y;
      } else {
        u = x;
        v = y;
      }
      uvs[(i + k) * 2] = u / tile;
      uvs[(i + k) * 2 + 1] = v / tile;
    }
  }

  source.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  if (source !== geometry) {
    geometry.dispose();
    return source;
  }
  return geometry;
}
