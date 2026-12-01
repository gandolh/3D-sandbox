import { itemAt } from "../item-at.js";
import type { Wall } from "../document.js";
import type { Plan } from "../geometry.js";
import type { M } from "../units.js";

export type Segment = Pick<Wall, "start" | "end">;

export function wallAngle(wall: Segment): number {
  const [x1, z1] = wall.start;
  const [x2, z2] = wall.end;
  return Math.atan2(-(z2 - z1), x2 - x1);
}

export function wallLength(wall: Segment): M {
  const [x1, z1] = wall.start;
  const [x2, z2] = wall.end;
  return Math.hypot(x2 - x1, z2 - z1);
}

export function wallMidpoint(wall: Segment): Plan {
  const [x1, z1] = wall.start;
  const [x2, z2] = wall.end;
  return [(x1 + x2) / 2, (z1 + z2) / 2];
}

export function wallBearing(wall: Segment): number {
  const [x1, z1] = wall.start;
  const [x2, z2] = wall.end;
  return ((Math.atan2(x2 - x1, -(z2 - z1)) * 180) / Math.PI + 360) % 360;
}

export interface WallEnd {
  plus: M;
  minus: M;
  tip: boolean;
}

export interface WallEnds {
  start: WallEnd;
  end: WallEnd;
}

const SHARED_END = 1e-6;

const PARALLEL = 1e-9;

type Vec = readonly [number, number];

const unit = (wall: Segment): Vec => {
  const length = wallLength(wall);
  return [(wall.end[0] - wall.start[0]) / length, (wall.end[1] - wall.start[1]) / length];
};
const cross = (a: Vec, b: Vec): number => a[0] * b[1] - a[1] * b[0];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1];
const near = (a: Plan, b: Plan): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < SHARED_END;

export function wallAcross(wall: Segment): Plan {
  const [dx, dz] = unit(wall);
  return [-dz, dx];
}

export function wallPoint(wall: Segment, along: M, across: M): Plan {
  const [dx, dz] = unit(wall);
  return [wall.start[0] + dx * along - dz * across, wall.start[1] + dz * along + dx * across];
}

export function squareEnds(wall: Segment): WallEnds {
  const length = wallLength(wall);
  return { start: { plus: 0, minus: 0, tip: false }, end: { plus: length, minus: length, tip: false } };
}

export function wallEnds(wall: Wall, walls: readonly Wall[]): WallEnds {
  const length = wallLength(wall);
  const ends = squareEnds(wall);
  if (length < SHARED_END) return ends;

  const d = unit(wall);
  const half = wall.thickness / 2;

  const endAt = (point: Plan, away: Vec): WallEnd | null => {
    const others: { away: Vec; half: number; angle: number }[] = [];
    for (const other of walls) {
      if (other === wall || other.id === wall.id || wallLength(other) < SHARED_END) continue;
      const o = unit(other);
      const leaves = near(other.start, point) ? o : near(other.end, point) ? ([-o[0], -o[1]] as const) : null;
      if (leaves === null) continue;
      let angle = Math.atan2(cross(away, leaves), dot(away, leaves));
      if (angle <= 0) angle += 2 * Math.PI;
      if (angle < PARALLEL || angle > 2 * Math.PI - PARALLEL) continue;
      others.push({ away: leaves, half: other.thickness / 2, angle });
    }
    if (others.length === 0) return null;

    const left = others.reduce((a, b) => (b.angle < a.angle ? b : a));
    const right = others.reduce((a, b) => (b.angle > a.angle ? b : a));

    const reach = (other: (typeof others)[number], side: 1 | -1): number => {
      const c = cross(away, other.away);
      if (Math.abs(c) < PARALLEL) return 0;
      return (side * (other.half + half * dot(away, other.away))) / c;
    };
    const tLeft = reach(left, 1);
    const tRight = reach(right, -1);
    if (Math.abs(tLeft) > length || Math.abs(tRight) > length) return null;

    const tip = left !== right && Math.abs(tLeft + tRight) > PARALLEL;
    return { plus: tLeft, minus: tRight, tip };
  };

  const start = endAt(wall.start, d);
  const end = endAt(wall.end, [-d[0], -d[1]]);
  if (start !== null) ends.start = start;
  if (end !== null) ends.end = { plus: length - end.minus, minus: length - end.plus, tip: end.tip };

  if (ends.start.plus > ends.end.plus || ends.start.minus > ends.end.minus) return squareEnds(wall);
  return ends;
}

export function wallOutline(wall: Wall, ends: WallEnds, from = 0, to = wallLength(wall)): [M, M][] {
  const length = wallLength(wall);
  const half = wall.thickness / 2;
  let out: [M, M][] = [
    [ends.start.plus, half],
    [ends.end.plus, half],
  ];
  if (ends.end.tip) out.push([length, 0]);
  out.push([ends.end.minus, -half], [ends.start.minus, -half]);
  if (ends.start.tip) out.push([0, 0]);

  if (from > SHARED_END) out = clipAlong(out, from, 1);
  if (to < length - SHARED_END) out = clipAlong(out, to, -1);
  return out;
}

function clipAlong(outline: readonly (readonly [M, M])[], at: M, side: 1 | -1): [M, M][] {
  const out: [M, M][] = [];
  outline.forEach((a, i) => {
    const b = itemAt(outline, (i + 1) % outline.length);
    const da = side * (a[0] - at);
    const db = side * (b[0] - at);
    if (da >= 0) out.push([a[0], a[1]]);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) out.push([at, a[1] + ((b[1] - a[1]) * da) / (da - db)]);
  });
  return out;
}
