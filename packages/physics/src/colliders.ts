import {
  bounds,
  degToRad,
  type Level,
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
      const [sx, sy, sz] = size;
      const scale = placement.scale;
      out.push({
        id: `placement:${placement.id}`,
        source: "placement",
        entity: placement.id,
        halfExtents: [(sx * scale) / 2, (sy * scale) / 2, (sz * scale) / 2],
        position: [placement.position[0], placement.position[1] + (sy * scale) / 2, placement.position[2]],
        rotationY: degToRad(placement.rotationY),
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
