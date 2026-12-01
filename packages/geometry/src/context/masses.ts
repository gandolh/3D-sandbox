import { type BuildingMass, bounds, degToRad, type Paving, type RoadNetwork, itemAt } from "@solstice/schema";
import * as THREE from "three";
import { ensureStandardAttributes } from "../attributes.js";
import { extrudePolygon } from "../polygon.js";
import { mergeSimple } from "./scatter.js";

type Corner = readonly [number, number, number];

export function buildMass(mass: BuildingMass): THREE.BufferGeometry {
  const walls = extrudePolygon(mass.footprint, 0, mass.height);
  if (mass.roofKind === "flat" || mass.pitch <= 0) return walls;

  const b = bounds(mass.footprint);
  const width = b.maxX - b.minX;
  const depth = b.maxZ - b.minZ;
  const ridgeAlongZ = mass.ridgeBearing === undefined ? depth >= width : mass.ridgeBearing % 180 === 0;
  const span = ridgeAlongZ ? width : depth;
  const rise = (span / 2) * Math.tan(degToRad(mass.pitch));
  const base = mass.height;
  const apex = base + rise;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;

  const positions: number[] = [];
  const push = (x: number, y: number, z: number) => positions.push(x, y, z);
  const quad = (a: Corner, c: Corner, d: Corner, e: Corner) => {
    push(...a);
    push(...c);
    push(...d);
    push(...a);
    push(...d);
    push(...e);
  };

  const tri = (a: Corner, c: Corner, d: Corner) => {
    push(...a);
    push(...c);
    push(...d);
  };

  if (ridgeAlongZ) {
    quad([b.minX, base, b.minZ], [b.minX, base, b.maxZ], [cx, apex, b.maxZ], [cx, apex, b.minZ]);
    quad([b.maxX, base, b.maxZ], [b.maxX, base, b.minZ], [cx, apex, b.minZ], [cx, apex, b.maxZ]);
    tri([b.minX, base, b.minZ], [cx, apex, b.minZ], [b.maxX, base, b.minZ]);
    tri([b.maxX, base, b.maxZ], [cx, apex, b.maxZ], [b.minX, base, b.maxZ]);
  } else {
    quad([b.minX, base, b.minZ], [b.minX, apex, cz], [b.maxX, apex, cz], [b.maxX, base, b.minZ]);
    quad([b.maxX, base, b.maxZ], [b.maxX, apex, cz], [b.minX, apex, cz], [b.minX, base, b.maxZ]);
    tri([b.minX, base, b.maxZ], [b.minX, apex, cz], [b.minX, base, b.minZ]);
    tri([b.maxX, base, b.minZ], [b.maxX, apex, cz], [b.maxX, base, b.maxZ]);
  }

  const roof = new THREE.BufferGeometry();
  roof.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  roof.computeVertexNormals();
  ensureStandardAttributes(roof);

  const merged = mergeSimple([walls, roof]);
  walls.dispose();
  roof.dispose();
  return merged;
}

export function buildRoad(road: RoadNetwork): THREE.BufferGeometry {
  const half = road.width / 2;
  const positions: number[] = [];
  const y = 0.02;

  for (let i = 0; i < road.path.length - 1; i++) {
    const a = itemAt(road.path, i);
    const b = itemAt(road.path, i + 1);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * half;
    const nz = (dx / len) * half;

    const a1 = [a[0] + nx, y, a[1] + nz];
    const a2 = [a[0] - nx, y, a[1] - nz];
    const b1 = [b[0] + nx, y, b[1] + nz];
    const b2 = [b[0] - nx, y, b[1] - nz];

    positions.push(...a1, ...b2, ...a2);
    positions.push(...a1, ...b1, ...b2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return ensureStandardAttributes(geometry);
}

export function buildPaving(paving: Paving): THREE.BufferGeometry {
  return extrudePolygon(paving.polygon, 0, paving.thickness);
}
