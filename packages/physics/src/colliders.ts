import {
  bounds,
  degToRad,
  fixtureFootprint,
  FLOOR_FINISH,
  type Level,
  type Placement,
  type Plan,
  type SceneDocument,
  squareEnds,
  type Wall,
  type WallEnds,
  wallAngle,
  wallEnds,
  wallLength,
  wallMidpoint,
  wallOutline,
} from "@solstice/schema";

export interface CuboidCollider {
  id: string;
  source: "wall" | "slab" | "terrain" | "mass" | "placement" | "fixture";
  entity: string;
  halfExtents: [number, number, number];
  position: [number, number, number];
  rotationY: number;
  outline?: [number, number][];
}

const EPSILON = 1e-4;

export interface PlacementSizes {
  get(assetId: string): readonly [number, number, number] | undefined;
}

export function deriveColliders(doc: SceneDocument, sizes?: PlacementSizes): CuboidCollider[] {
  const out: CuboidCollider[] = [];

  const [sx, sz] = doc.site.terrain.size;
  out.push({
    id: "terrain",
    source: "terrain",
    entity: "terrain",
    halfExtents: [sx / 2, 0.5, sz / 2],
    position: [0, -0.5, 0],
    rotationY: 0,
  });

  if (sizes !== undefined) {
    for (const placement of doc.subject.placements) {
      const size = sizes.get(placement.asset);
      if (size === undefined) continue;
      out.push({
        id: `placement:${placement.id}`,
        source: "placement",
        entity: placement.id,
        ...placementBox(placement, size),
      });
    }
  }

  for (const fixture of doc.subject.fixtures ?? []) {
    if (fixture.kind === "rug") continue;
    out.push({
      id: `fixture:${fixture.id}`,
      source: "fixture",
      entity: fixture.id,
      halfExtents: [fixture.width / 2, fixture.height / 2, fixture.depth / 2],
      position: [fixture.position[0], fixture.position[1] + fixture.height / 2, fixture.position[2]],
      rotationY: degToRad(fixture.rotationY),
    });
  }

  for (const level of doc.subject.levels) {
    for (const wall of level.walls) out.push(...wallColliders(wall, level, wallEnds(wall, level.walls)));

    for (const slab of level.slabs) {
      const b = bounds(slab.polygon);
      out.push({
        id: `slab:${slab.id}`,
        source: "slab",
        entity: slab.id,
        halfExtents: [(b.maxX - b.minX) / 2, slab.thickness / 2, (b.maxZ - b.minZ) / 2],
        position: [(b.minX + b.maxX) / 2, level.elevation - slab.thickness / 2, (b.minZ + b.maxZ) / 2],
        rotationY: 0,
      });
    }
  }

  for (const mass of doc.context.masses) {
    const b = bounds(mass.footprint);
    out.push({
      id: `mass:${mass.id}`,
      source: "mass",
      entity: mass.id,
      halfExtents: [(b.maxX - b.minX) / 2, mass.height / 2, (b.maxZ - b.minZ) / 2],
      position: [(b.minX + b.maxX) / 2, mass.height / 2, (b.minZ + b.maxZ) / 2],
      rotationY: 0,
    });
  }

  return out;
}

/** A floor finish or a rug: it is drawn on the slab and has no collider. */
export interface FloorCover {
  outline: readonly Plan[];
  top: number;
}

export function floorCovers(doc: SceneDocument): FloorCover[] {
  const finishes = doc.subject.levels.flatMap((level) =>
    level.rooms
      .filter((room) => room.floor !== undefined)
      .map((room) => ({ outline: room.polygon, top: level.elevation + FLOOR_FINISH })),
  );
  const rugs = (doc.subject.fixtures ?? [])
    .filter((fixture) => fixture.kind === "rug")
    .map((rug) => ({ outline: fixtureFootprint(rug), top: rug.position[1] + rug.height }));
  return [...finishes, ...rugs];
}

export type PlacementBox = Pick<CuboidCollider, "halfExtents" | "position" | "rotationY">;

type PlacementPose = Pick<Placement, "position" | "rotationY" | "rotationX" | "scale">;

export function placementBox(placement: PlacementPose, size: readonly [number, number, number]): PlacementBox {
  const [sx, sy, sz] = size;
  const scale = placement.scale;
  const rotationY = degToRad(placement.rotationY);
  if ((placement.rotationX ?? 0) === 0) {
    return {
      halfExtents: [(sx * scale) / 2, (sy * scale) / 2, (sz * scale) / 2],
      position: [placement.position[0], placement.position[1] + (sy * scale) / 2, placement.position[2]],
      rotationY,
    };
  }
  const { half, centre } = tiltedBounds(placement, size);
  return {
    halfExtents: half,
    position: [placement.position[0] + centre[0], placement.position[1] + centre[1], placement.position[2] + centre[2]],
    rotationY,
  };
}

export function placementCentre(
  placement: PlacementPose,
  size: readonly [number, number, number],
): [number, number, number] {
  if ((placement.rotationX ?? 0) === 0) return [0, (size[1] * placement.scale) / 2, 0];
  return tiltedBounds(placement, size).centre;
}

function tiltedBounds(
  placement: PlacementPose,
  size: readonly [number, number, number],
): { half: [number, number, number]; centre: [number, number, number] } {
  const [sx, sy, sz] = size;
  const scale = placement.scale;
  const tilt = degToRad(placement.rotationX ?? 0);
  const yaw = degToRad(placement.rotationY);
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const halfDepth = (sz * scale) / 2;
  const ys: number[] = [];
  const zs: number[] = [];
  for (const y of [0, sy * scale]) {
    for (const z of [-halfDepth, halfDepth]) {
      ys.push(y * cos - z * sin);
      zs.push(y * sin + z * cos);
    }
  }
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const [minZ, maxZ] = [Math.min(...zs), Math.max(...zs)];
  const forward = (minZ + maxZ) / 2;
  return {
    half: [(sx * scale) / 2, (maxY - minY) / 2, (maxZ - minZ) / 2],
    centre: [forward * Math.sin(yaw), (minY + maxY) / 2, forward * Math.cos(yaw)],
  };
}

export function wallColliders(wall: Wall, level: Level, ends: WallEnds = squareEnds(wall)): CuboidCollider[] {
  const length = wallLength(wall);
  if (length < EPSILON) return [];

  const height = wall.height ?? level.height;
  const rotationY = wallAngle(wall);
  const [midX, midZ] = wallMidpoint(wall);
  const halfThickness = wall.thickness / 2;

  const place = (suffix: string, uStart: number, uEnd: number, vStart: number, vEnd: number): CuboidCollider | null => {
    const du = uEnd - uStart;
    const dv = vEnd - vStart;
    if (du <= EPSILON || dv <= EPSILON) return null;

    const vCentre = (vStart + vEnd) / 2;
    const at = (u: number): [number, number, number] => [
      midX + Math.cos(rotationY) * u,
      level.elevation + vCentre,
      midZ - Math.sin(rotationY) * u,
    ];

    const outline = wallOutline(wall, ends, uStart, uEnd);
    const us = outline.map(([u]) => u);
    const lo = Math.min(...us);
    const hi = Math.max(...us);
    const centre = (lo + hi) / 2;
    const box =
      outline.length === 4 &&
      outline.every(
        ([u, across]) =>
          (Math.abs(u - uStart) < EPSILON || Math.abs(u - uEnd) < EPSILON) &&
          Math.abs(Math.abs(across) - halfThickness) < EPSILON,
      );
    return {
      id: `wall:${wall.id}${suffix}`,
      source: "wall",
      entity: wall.id,
      halfExtents: [(hi - lo) / 2, dv / 2, halfThickness],
      position: at(centre - length / 2),
      rotationY,
      ...(box ? {} : { outline: outline.map(([u, across]): [number, number] => [u - centre, across]) }),
    };
  };

  const openings = [...wall.openings].sort((a, b) => a.offset - b.offset);
  const out: CuboidCollider[] = [];
  let cursor = 0;

  openings.forEach((opening, i) => {
    const near = opening.offset;
    const far = opening.offset + opening.width;

    const solid = place(`:s${i}`, cursor, near, 0, height);
    if (solid !== null) out.push(solid);

    const below = place(`:b${i}`, near, far, 0, opening.sill);
    if (below !== null) out.push(below);
    const above = place(`:a${i}`, near, far, opening.sill + opening.height, height);
    if (above !== null) out.push(above);

    cursor = Math.max(cursor, far);
  });

  const tail = place(openings.length === 0 ? "" : `:s${openings.length}`, cursor, length, 0, height);
  if (tail !== null) out.push(tail);

  return out;
}

export { degToRad };
