import { bounds, degToRad, type Roof } from "@solstice/schema";
import * as THREE from "three";
import { ensureStandardAttributes } from "../attributes.js";
import { extrudePolygon } from "../polygon.js";

export class UnsupportedRoofError extends Error {
  constructor(kind: string) {
    super(
      `Roof kind "${kind}" is not implemented yet. Gable, flat and shed are supported; ` +
        `hip lofting over a non-rectangular footprint is an open question.`,
    );
    this.name = "UnsupportedRoofError";
  }
}

const SLAB = 0.25;

type Quarter = 0 | 1 | 2 | 3;

const quarterOf = (fall: number | undefined): Quarter => (((Math.round((fall ?? 0) / 90) % 4) + 4) % 4) as Quarter;

function shedSpan(roof: Roof): number {
  const b = bounds(roof.footprint);
  return quarterOf(roof.fall) % 2 === 0 ? b.maxZ - b.minZ : b.maxX - b.minX;
}

function buildShed(roof: Roof): THREE.BufferGeometry {
  const b = bounds(roof.footprint);
  const slope = Math.tan(degToRad(roof.pitch));
  const fromLowEdge: Record<Quarter, (x: number, z: number) => number> = {
    0: (_x, z) => z - b.minZ,
    1: (x) => b.maxX - x,
    2: (_x, z) => b.maxZ - z,
    3: (x) => x - b.minX,
  };
  const distance = fromLowEdge[quarterOf(roof.fall)];

  type Point = [number, number, number];
  const under = (x: number, z: number): Point => [x, roof.baseElevation + distance(x, z) * slope, z];
  const over = ([x, y, z]: Point): Point => [x, y + SLAB, z];

  const b0 = under(b.minX, b.minZ);
  const b1 = under(b.maxX, b.minZ);
  const b2 = under(b.maxX, b.maxZ);
  const b3 = under(b.minX, b.maxZ);
  const [t0, t1, t2, t3] = [over(b0), over(b1), over(b2), over(b3)];

  const positions: number[] = [];
  const quad = (a: Point, c: Point, d: Point, e: Point) => positions.push(...a, ...c, ...d, ...a, ...d, ...e);
  quad(t0, t3, t2, t1);
  quad(b0, b1, b2, b3);
  quad(b0, t0, t1, b1);
  quad(b3, b2, t2, t3);
  quad(b0, b3, t3, t0);
  quad(b1, t1, t2, b2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return ensureStandardAttributes(geometry);
}

export function buildRoof(roof: Roof): THREE.BufferGeometry {
  if (roof.kind === "flat") {
    return extrudePolygon(roof.footprint, roof.baseElevation, SLAB);
  }
  if (roof.kind === "shed") {
    return buildShed(roof);
  }
  if (roof.kind === "hip") {
    throw new UnsupportedRoofError(roof.kind);
  }

  const b = bounds(roof.footprint);
  const width = b.maxX - b.minX;
  const depth = b.maxZ - b.minZ;
  const ridgeAlongZ = roof.ridgeBearing === undefined ? depth >= width : roof.ridgeBearing % 180 === 0;

  const span = ridgeAlongZ ? width : depth;
  const rise = (span / 2) * Math.tan(degToRad(roof.pitch));
  const base = roof.baseElevation;
  const apex = base + rise;

  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;

  const positions: number[] = [];
  const push = (x: number, y: number, z: number) => positions.push(x, y, z);
  const quad = (
    a: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    e: [number, number, number],
  ) => {
    push(...a);
    push(...c);
    push(...d);
    push(...a);
    push(...d);
    push(...e);
  };
  const tri = (a: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    push(...a);
    push(...c);
    push(...d);
  };

  if (ridgeAlongZ) {
    const r1: [number, number, number] = [cx, apex, b.minZ];
    const r2: [number, number, number] = [cx, apex, b.maxZ];
    quad([b.minX, base, b.minZ], [b.minX, base, b.maxZ], r2, r1);
    quad([b.maxX, base, b.maxZ], [b.maxX, base, b.minZ], r1, r2);
    tri([b.minX, base, b.minZ], r1, [b.maxX, base, b.minZ]);
    tri([b.maxX, base, b.maxZ], r2, [b.minX, base, b.maxZ]);
  } else {
    const r1: [number, number, number] = [b.minX, apex, cz];
    const r2: [number, number, number] = [b.maxX, apex, cz];
    quad([b.minX, base, b.minZ], r1, r2, [b.maxX, base, b.minZ]);
    quad([b.maxX, base, b.maxZ], r2, r1, [b.minX, base, b.maxZ]);
    tri([b.minX, base, b.maxZ], r1, [b.minX, base, b.minZ]);
    tri([b.maxX, base, b.minZ], r2, [b.maxX, base, b.maxZ]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return ensureStandardAttributes(geometry);
}

export function roofRise(roof: Roof): number {
  if (roof.kind === "flat") return 0;
  if (roof.kind === "shed") return shedSpan(roof) * Math.tan(degToRad(roof.pitch));
  const b = bounds(roof.footprint);
  const width = b.maxX - b.minX;
  const depth = b.maxZ - b.minZ;
  const ridgeAlongZ = roof.ridgeBearing === undefined ? depth >= width : roof.ridgeBearing % 180 === 0;
  const span = ridgeAlongZ ? width : depth;
  return (span / 2) * Math.tan(degToRad(roof.pitch));
}
