import type { ScatterField } from "../document.js";
import { bounds, pointInPolygon, polygonNetArea } from "../geometry.js";
import type { M } from "../units.js";
import { mulberry32, pick, randomBetween } from "./random.js";

export interface ScatterInstance {
  asset: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
}

export interface ScatterEstimate {
  net: number;
  instances: number;
}

export interface ScatterLattice {
  originX: M;
  originZ: M;
  stepX: M;
  stepZ: M;
  countX: number;
  countZ: number;
}

export function scatterLattice(field: ScatterField): ScatterLattice {
  const [along, across] = field.rowSpacing;
  const b = bounds(field.area);
  const originX = b.minX + along / 2;
  const originZ = b.maxZ - across / 2;
  return {
    originX,
    originZ,
    stepX: along,
    stepZ: -across,
    countX: cellCount(originX, b.maxX, along),
    countZ: cellCount(-originZ, -b.minZ, across),
  };
}

const cellCount = (origin: M, limit: M, step: M): number =>
  origin > limit ? 0 : Math.floor((limit - origin) / step) + 1;

export function estimateScatterInstances(field: ScatterField): ScatterEstimate {
  const net = polygonNetArea(field.area, field.exclude);

  if (field.arrangement === "rows") {
    const lattice = scatterLattice(field);
    const cells = lattice.countX * lattice.countZ;
    if (cells > MAX_INSTANCES) return { net, instances: cells };
    return { net, instances: rowInstances(field).length };
  }

  return { net, instances: scatterTarget(net, field.density) };
}

const scatterTarget = (net: number, density: number): number => Math.round((net / 100) * density);

export function scatterSeed(field: Pick<ScatterField, "id" | "seed">): number {
  let hash = field.seed >>> 0;
  for (const ch of field.id) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0;
  return hash;
}

const MAX_INSTANCES = 200_000;
const MAX_ATTEMPTS = 2_000_000;

export function scatterInstances(field: ScatterField): ScatterInstance[] {
  if (field.arrangement === "rows") return rowInstances(field);

  const target = Math.min(scatterTarget(polygonNetArea(field.area, field.exclude), field.density), MAX_INSTANCES);
  if (target === 0) return [];

  const b = bounds(field.area);
  const rng = mulberry32(scatterSeed(field));
  const out: ScatterInstance[] = [];

  const maxAttempts = Math.min(target * 40 + 1000, MAX_ATTEMPTS);
  let attempts = 0;

  while (out.length < target && attempts < maxAttempts) {
    attempts++;
    const x = randomBetween(rng, b.minX, b.maxX);
    const z = randomBetween(rng, b.maxZ, b.minZ);
    if (!pointInPolygon([x, z], field.area)) continue;
    if (field.exclude.some((poly) => pointInPolygon([x, z], poly))) continue;

    out.push({
      asset: pick(rng, field.assets),
      position: [x, 0, z],
      rotationY: 180 - rng() * 360,
      scale: randomBetween(rng, field.scaleRange[0], field.scaleRange[1]),
    });
  }

  return out;
}

function rowInstances(field: ScatterField): ScatterInstance[] {
  const lattice = scatterLattice(field);
  const rng = mulberry32(scatterSeed(field));
  const out: ScatterInstance[] = [];

  const jitterX = lattice.stepX / 4;
  const jitterZ = lattice.stepZ / 4;

  const cells = lattice.countX * lattice.countZ;
  if (cells > MAX_INSTANCES) {
    throw new RangeError(
      `scatter field "${field.id}" lays out ${cells.toLocaleString("en-GB")} lattice cells, past the ${MAX_INSTANCES.toLocaleString("en-GB")} ceiling`,
    );
  }

  for (let iz = 0; iz < lattice.countZ; iz++) {
    const z = lattice.originZ + iz * lattice.stepZ;
    for (let ix = 0; ix < lattice.countX; ix++) {
      const x = lattice.originX + ix * lattice.stepX;
      const px = x + randomBetween(rng, -jitterX, jitterX);
      const pz = z + randomBetween(rng, -jitterZ, jitterZ);
      const rotation = 180 - rng() * 360;
      const scale = randomBetween(rng, field.scaleRange[0], field.scaleRange[1]);
      const asset = pick(rng, field.assets);

      if (!pointInPolygon([px, pz], field.area)) continue;
      if (field.exclude.some((poly) => pointInPolygon([px, pz], poly))) continue;

      out.push({ asset, position: [px, 0, pz], rotationY: rotation, scale });
    }
  }
  return out;
}
