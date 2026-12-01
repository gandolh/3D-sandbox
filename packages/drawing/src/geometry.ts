import {
  type Opening,
  squareEnds,
  type Wall,
  type WallEnds,
  wallAngle,
  wallLength,
  wallOutline,
  wallPoint,
} from "@solstice/schema";

export type Pt = readonly [number, number];

export interface Sheet {
  mmPerM: number;
  originX: number;
  originZ: number;
  margin: number;
  height: number;
}

export const project = (sheet: Sheet, x: number, z: number): Pt => [
  sheet.margin + (x - sheet.originX) * sheet.mmPerM,
  sheet.margin + (z - sheet.originZ) * sheet.mmPerM,
];

export function wallCorners(wall: Wall, ends: WallEnds = squareEnds(wall)): [number, number][] {
  return wallOutline(wall, ends).map(([along, across]) => {
    const [x, z] = wallPoint(wall, along, across);
    return [x, z];
  });
}

export interface OpeningPlan {
  opening: Opening;
  near: [number, number];
  far: [number, number];
  along: [number, number];
  normal: [number, number];
  halfThickness: number;
}

export function openingPlan(wall: Wall, opening: Opening): OpeningPlan {
  const angle = wallAngle(wall);
  const dx = Math.cos(angle);
  const dz = -Math.sin(angle);
  const [x1, z1] = wall.start;
  const at = (d: number): [number, number] => [x1 + dx * d, z1 + dz * d];
  return {
    opening,
    near: at(opening.offset),
    far: at(opening.offset + opening.width),
    along: [dx, dz],
    normal: [dz, -dx],
    halfThickness: wall.thickness / 2,
  };
}

export const cutsThrough = (opening: Opening, cut: number): boolean =>
  opening.sill < cut && opening.sill + opening.height > cut;

export const wallSpan = (wall: Wall): number => wallLength(wall);
