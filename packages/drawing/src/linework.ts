import { type Opening, squareEnds, type Wall, type WallEnds, wallOutline, wallPoint } from "@solstice/schema";
import { cutsThrough, openingPlan, wallSpan } from "./geometry.js";

export type WorldPt = readonly [number, number];

export function wallSolids(wall: Wall, cut: number, ends: WallEnds = squareEnds(wall)): [number, number][][] {
  const length = wallSpan(wall);
  const holes = wall.openings
    .filter((o) => cutsThrough(o, cut))
    .map((o) => [o.offset, o.offset + o.width] as const)
    .sort((a, b) => a[0] - b[0]);

  const spans: [number, number][] = [];
  let cursor = 0;
  for (const [from, to] of holes) {
    if (from > cursor) spans.push([cursor, from]);
    cursor = Math.max(cursor, to);
  }
  if (cursor < length) spans.push([cursor, length]);

  return spans.map(([from, to]) =>
    wallOutline(wall, ends, from, to)
      .reverse()
      .map(([along, across]): [number, number] => {
        const [x, z] = wallPoint(wall, along, across);
        return [x, z];
      }),
  );
}

export type OpeningMark =
  | { kind: "hidden"; from: WorldPt; to: WorldPt }
  | {
      kind: "window";
      reveals: readonly [readonly [WorldPt, WorldPt], readonly [WorldPt, WorldPt]];
      glazing: readonly [WorldPt, WorldPt];
    }
  | {
      kind: "door";
      jambs: readonly [readonly [WorldPt, WorldPt], readonly [WorldPt, WorldPt]];
      hinge: WorldPt;
      leaf: WorldPt;
      shut: WorldPt;
    };

export function openingMark(wall: Wall, opening: Opening, cut: number): OpeningMark {
  const plan = openingPlan(wall, opening);
  const [ax, az] = plan.near;
  const [bx, bz] = plan.far;
  const [nx, nz] = plan.normal;
  const h = plan.halfThickness;

  if (!cutsThrough(opening, cut)) return { kind: "hidden", from: [ax, az], to: [bx, bz] };

  if (opening.kind === "window") {
    return {
      kind: "window",
      reveals: [
        [
          [ax + nx * h, az + nz * h],
          [bx + nx * h, bz + nz * h],
        ],
        [
          [ax - nx * h, az - nz * h],
          [bx - nx * h, bz - nz * h],
        ],
      ],
      glazing: [
        [ax, az],
        [bx, bz],
      ],
    };
  }

  const w = opening.width;
  return {
    kind: "door",
    jambs: [
      [
        [ax + nx * h, az + nz * h],
        [ax - nx * h, az - nz * h],
      ],
      [
        [bx + nx * h, bz + nz * h],
        [bx - nx * h, bz - nz * h],
      ],
    ],
    hinge: [ax, az],
    leaf: [ax + nx * w, az + nz * w],
    shut: [bx, bz],
  };
}

export function sweepFlag(
  hinge: readonly [number, number],
  from: readonly [number, number],
  to: readonly [number, number],
): 0 | 1 {
  const cross = (from[0] - hinge[0]) * (to[1] - hinge[1]) - (from[1] - hinge[1]) * (to[0] - hinge[0]);
  return cross > 0 ? 1 : 0;
}
