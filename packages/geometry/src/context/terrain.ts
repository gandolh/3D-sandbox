import { itemAt, type Level, type Plan, pointInPolygon, signedArea } from "@solstice/schema";
import * as THREE from "three";
import { ensureStandardAttributes } from "../attributes.js";

const GROUND_TOLERANCE = 0.001;
const SNAP = 1e-6;
const ON_SEGMENT = 1e-6;
const PROBE = 1e-4;

type Point = readonly [number, number];

interface Segment {
  a: Point;
  b: Point;
  cuts: Point[];
}

interface Edge {
  from: Point;
  to: Point;
  fromKey: string;
  toKey: string;
  used: boolean;
}

export interface GroundSlab {
  id: string;
  polygon: readonly Plan[];
}

class TerrainCutError extends Error {}

export function groundSlabs(levels: readonly Level[]): GroundSlab[] {
  return levels.flatMap((level) =>
    level.slabs
      .filter((slab) => level.elevation - slab.thickness <= GROUND_TOLERANCE && level.elevation >= -GROUND_TOLERANCE)
      .map((slab) => ({ id: slab.id, polygon: slab.polygon })),
  );
}

export function buildTerrain(size: readonly [number, number], slabs: readonly GroundSlab[]): THREE.BufferGeometry {
  const [sx, sz] = size;
  const holes: Point[][] = [];
  for (const slab of slabs) {
    const ring = cleanRing(slab.polygon.map(([x, z]) => snapPoint(x, -z)));
    if (ring.length < 3) continue;
    if (crossesItself(ring)) {
      // eslint-disable-next-line no-console -- the package has no logger; an uncut slab has to be heard
      console.warn(`[geometry] slab ${slab.id} is left uncut from the terrain: its outline crosses itself`);
      continue;
    }
    const area = signedArea(ring);
    if (Math.abs(area) < SNAP) continue;
    holes.push(area > 0 ? ring.reverse() : ring);
  }

  if (holes.length === 0) return plane(sx, sz);

  let shapes: THREE.Shape[];
  try {
    shapes = cutShapes(sx / 2, sz / 2, holes);
  } catch (error) {
    if (!(error instanceof TerrainCutError)) throw error;
    // eslint-disable-next-line no-console -- the package has no logger; an uncut terrain has to be heard
    console.warn(`[geometry] the terrain is left uncut: ${error.message}`);
    return plane(sx, sz);
  }

  const ground = new THREE.ShapeGeometry(shapes);
  const position = ground.getAttribute("position");
  const uv = ground.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) + sx / 2) / sx, (position.getY(i) + sz / 2) / sz);
  }
  uv.needsUpdate = true;
  ground.rotateX(-Math.PI / 2);
  return ensureStandardAttributes(ground);
}

function plane(sx: number, sz: number): THREE.BufferGeometry {
  const ground = new THREE.PlaneGeometry(sx, sz);
  ground.rotateX(-Math.PI / 2);
  return ensureStandardAttributes(ground);
}

function cutShapes(hx: number, hz: number, holes: readonly Point[][]): THREE.Shape[] {
  const site: Point[] = [snapPoint(-hx, -hz), snapPoint(hx, -hz), snapPoint(hx, hz), snapPoint(-hx, hz)];
  const inGround = (p: Point): boolean =>
    Math.abs(p[0]) < hx && Math.abs(p[1]) < hz && !holes.some((hole) => pointInPolygon(p, hole));

  const segments: Segment[] = [site, ...holes].flatMap((ring) =>
    ring.map((a, i) => ({ a, b: itemAt(ring, (i + 1) % ring.length), cuts: [] })),
  );
  splitAtMeetings(segments);

  const edges = new Map<string, Edge>();
  for (const segment of segments) {
    const points = sortAlong(segment);
    for (let i = 1; i < points.length; i++) {
      const from = itemAt(points, i - 1);
      const to = itemAt(points, i);
      const fromKey = keyOf(from);
      const toKey = keyOf(to);
      if (fromKey === toKey) continue;
      const dx = to[0] - from[0];
      const dz = to[1] - from[1];
      const length = Math.hypot(dx, dz);
      const mx = (from[0] + to[0]) / 2;
      const mz = (from[1] + to[1]) / 2;
      const nx = (-dz / length) * PROBE;
      const nz = (dx / length) * PROBE;
      if (!inGround([mx + nx, mz + nz]) || inGround([mx - nx, mz - nz])) continue;
      edges.set(`${fromKey}>${toKey}`, { from, to, fromKey, toKey, used: false });
    }
  }

  const leaving = new Map<string, Edge[]>();
  for (const edge of edges.values()) leaving.set(edge.fromKey, [...(leaving.get(edge.fromKey) ?? []), edge]);

  const outers: Point[][] = [];
  const inners: Point[][] = [];
  for (const start of edges.values()) {
    if (start.used) continue;
    const ring = traceRing(start, leaving);
    const area = signedArea(ring);
    if (area > SNAP) outers.push(ring);
    else if (area < -SNAP) inners.push(ring);
  }

  const shapes = outers.map((ring) => ({ ring, area: signedArea(ring), shape: shapeOf(ring) }));
  for (const inner of inners) {
    const probe = leftOfFirstEdge(inner);
    let owner: (typeof shapes)[number] | undefined;
    for (const candidate of shapes) {
      if (!pointInPolygon(probe, candidate.ring)) continue;
      if (owner === undefined || candidate.area < owner.area) owner = candidate;
    }
    if (owner === undefined) throw new TerrainCutError("a hole lies outside every piece of ground");
    owner.shape.holes.push(pathOf(inner));
  }
  return shapes.map(({ shape }) => shape);
}

function splitAtMeetings(segments: Segment[]): void {
  for (let i = 0; i < segments.length; i++) {
    const s = itemAt(segments, i);
    for (let j = i + 1; j < segments.length; j++) {
      const t = itemAt(segments, j);
      for (const p of [t.a, t.b]) if (strictlyOn(p, s)) s.cuts.push(p);
      for (const p of [s.a, s.b]) if (strictlyOn(p, t)) t.cuts.push(p);
      const crossing = properCrossing(s, t);
      if (crossing !== null) {
        s.cuts.push(crossing);
        t.cuts.push(crossing);
      }
    }
  }
}

function strictlyOn(p: Point, { a, b }: Segment): boolean {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lengthSq = dx * dx + dz * dz;
  const along = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lengthSq;
  const length = Math.sqrt(lengthSq);
  if (along * length <= ON_SEGMENT || (1 - along) * length <= ON_SEGMENT) return false;
  const off = Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / length;
  return off <= ON_SEGMENT;
}

function properCrossing(s: Segment, t: Segment): Point | null {
  const rx = s.b[0] - s.a[0];
  const rz = s.b[1] - s.a[1];
  const qx = t.b[0] - t.a[0];
  const qz = t.b[1] - t.a[1];
  const denom = rx * qz - rz * qx;
  const sLength = Math.hypot(rx, rz);
  const tLength = Math.hypot(qx, qz);
  if (Math.abs(denom) <= 1e-12 * sLength * tLength) return null;
  const wx = t.a[0] - s.a[0];
  const wz = t.a[1] - s.a[1];
  const u = (wx * qz - wz * qx) / denom;
  const v = (wx * rz - wz * rx) / denom;
  if (u * sLength <= ON_SEGMENT || (1 - u) * sLength <= ON_SEGMENT) return null;
  if (v * tLength <= ON_SEGMENT || (1 - v) * tLength <= ON_SEGMENT) return null;
  return snapPoint(s.a[0] + u * rx, s.a[1] + u * rz);
}

function sortAlong({ a, b, cuts }: Segment): Point[] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const along = (p: Point): number => (p[0] - a[0]) * dx + (p[1] - a[1]) * dz;
  return [a, ...[...cuts].sort((p, q) => along(p) - along(q)), b];
}

function traceRing(start: Edge, leaving: ReadonlyMap<string, readonly Edge[]>): Point[] {
  const ring: Point[] = [];
  let edge = start;
  for (;;) {
    edge.used = true;
    ring.push(edge.from);
    if (edge.toKey === start.fromKey) return ring;
    const next = rightmostTurn(edge, leaving.get(edge.toKey) ?? []);
    if (next === undefined) throw new TerrainCutError("an outline does not close");
    edge = next;
  }
}

function rightmostTurn(incoming: Edge, candidates: readonly Edge[]): Edge | undefined {
  const ix = incoming.to[0] - incoming.from[0];
  const iz = incoming.to[1] - incoming.from[1];
  let best: Edge | undefined;
  let bestTurn = Infinity;
  for (const candidate of candidates) {
    if (candidate.used) continue;
    const ox = candidate.to[0] - candidate.from[0];
    const oz = candidate.to[1] - candidate.from[1];
    const turn = Math.atan2(ix * oz - iz * ox, ix * ox + iz * oz);
    if (turn < bestTurn) {
      bestTurn = turn;
      best = candidate;
    }
  }
  return best;
}

function leftOfFirstEdge(ring: readonly Point[]): Point {
  const a = itemAt(ring, 0);
  const b = itemAt(ring, 1);
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  return [(a[0] + b[0]) / 2 - (dz / length) * PROBE, (a[1] + b[1]) / 2 + (dx / length) * PROBE];
}

function crossesItself(ring: readonly Point[]): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = itemAt(ring, i);
    const b = itemAt(ring, (i + 1) % n);
    for (let j = i + 1; j < n; j++) {
      const c = itemAt(ring, j);
      const d = itemAt(ring, (j + 1) % n);
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) {
        const shared = j === i + 1 ? b : a;
        const before = j === i + 1 ? a : b;
        const after = j === i + 1 ? d : c;
        if (foldsBack(before, shared, after)) return true;
        continue;
      }
      if (segmentsTouch(a, b, c, d)) return true;
    }
  }
  return false;
}

function foldsBack(before: Point, shared: Point, after: Point): boolean {
  const ax = before[0] - shared[0];
  const az = before[1] - shared[1];
  const bx = after[0] - shared[0];
  const bz = after[1] - shared[1];
  return Math.abs(ax * bz - az * bx) <= 1e-12 * Math.hypot(ax, az) * Math.hypot(bx, bz) && ax * bx + az * bz > 0;
}

function segmentsTouch(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  return (
    (o1 === 0 && within(a, c, b)) ||
    (o2 === 0 && within(a, d, b)) ||
    (o3 === 0 && within(c, a, d)) ||
    (o4 === 0 && within(c, b, d))
  );
}

function orientation(p: Point, q: Point, r: Point): -1 | 0 | 1 {
  const value = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (Math.abs(value) <= SNAP * SNAP) return 0;
  return value > 0 ? 1 : -1;
}

const within = (p: Point, q: Point, r: Point): boolean =>
  q[0] <= Math.max(p[0], r[0]) &&
  q[0] >= Math.min(p[0], r[0]) &&
  q[1] <= Math.max(p[1], r[1]) &&
  q[1] >= Math.min(p[1], r[1]);

function cleanRing(points: readonly Point[]): Point[] {
  const ring: Point[] = [];
  for (const p of points) {
    const last = ring.at(-1);
    if (last === undefined || keyOf(last) !== keyOf(p)) ring.push(p);
  }
  while (ring.length > 1 && keyOf(itemAt(ring, 0)) === keyOf(itemAt(ring, ring.length - 1))) ring.pop();
  return ring;
}

const snapPoint = (x: number, y: number): Point => [Math.round(x / SNAP) * SNAP, Math.round(y / SNAP) * SNAP];

const keyOf = (p: Point): string => `${Math.round(p[0] / SNAP)},${Math.round(p[1] / SNAP)}`;

function shapeOf(ring: readonly Point[]): THREE.Shape {
  const shape = new THREE.Shape();
  trace(shape, ring);
  return shape;
}

function pathOf(ring: readonly Point[]): THREE.Path {
  const path = new THREE.Path();
  trace(path, ring);
  return path;
}

function trace(path: THREE.Path, ring: readonly Point[]): void {
  const first = itemAt(ring, 0);
  path.moveTo(first[0], first[1]);
  for (let i = 1; i < ring.length; i++) {
    const p = itemAt(ring, i);
    path.lineTo(p[0], p[1]);
  }
  path.closePath();
}
