import { itemAt } from "@solstice/schema";
import type { Level, SceneDocument, Wall } from "@solstice/schema";
import { clean, directionOf, type Pt } from "./snap.js";

export const SAME_POINT = 1e-6;

export const samePoint = (a: Pt, b: Pt): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < SAME_POINT;

export interface Chain {
  points: readonly (readonly [number, number])[];
  wallIds: readonly string[];
}

export type Placement =
  | { kind: "started"; chain: Chain }
  | { kind: "ignored"; reason: "same point" | "a loop needs three walls" }
  | { kind: "wall"; start: [number, number]; end: [number, number]; chain: Chain | null; closes: boolean };

export function placePoint(chain: Chain | null, point: Pt): Placement {
  if (chain === null || chain.points.length === 0) {
    return { kind: "started", chain: { points: [[point[0], point[1]]], wallIds: [] } };
  }
  const last = itemAt(chain.points, chain.points.length - 1);
  if (samePoint(point, last)) return { kind: "ignored", reason: "same point" };

  const first = itemAt(chain.points, 0);
  const start: [number, number] = [last[0], last[1]];
  if (samePoint(point, first)) {
    if (chain.points.length < 3) return { kind: "ignored", reason: "a loop needs three walls" };
    return { kind: "wall", start, end: [first[0], first[1]], chain: null, closes: true };
  }
  return {
    kind: "wall",
    start,
    end: [point[0], point[1]],
    chain: { points: [...chain.points, [point[0], point[1]]], wallIds: chain.wallIds },
    closes: false,
  };
}

export const recordWall = (chain: Chain, id: string): Chain => ({
  ...chain,
  wallIds: [...chain.wallIds, id],
});

export function trimChain(chain: Chain, exists: (id: string) => boolean): Chain | null {
  let { points, wallIds } = chain;
  while (wallIds.length > 0 && !exists(itemAt(wallIds, wallIds.length - 1))) {
    wallIds = wallIds.slice(0, -1);
    points = points.slice(0, -1);
  }
  return points.length === 0 ? null : { points, wallIds };
}

export function pointAlong(from: Pt, direction: readonly [number, number], length: number): [number, number] {
  return [clean(from[0] + direction[0] * length), clean(from[1] + direction[1] * length)];
}

export const pointAtBearing = (from: Pt, bearing: number, length: number): [number, number] =>
  pointAlong(from, directionOf(bearing), length);

export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export function documentIds(doc: SceneDocument): Set<string> {
  const ids = new Set<string>();
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (node === null || typeof node !== "object") return;
    const id = (node as { id?: unknown }).id;
    if (typeof id === "string") ids.add(id);
    for (const value of Object.values(node)) walk(value);
  };
  walk(doc.subject);
  walk(doc.context);
  walk(doc.shots);
  return ids;
}

export function nextId(doc: SceneDocument, prefix: string, pad = 2): string {
  const ids = documentIds(doc);
  const pattern = new RegExp(`^${prefix.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&")}(\\d+)$`);
  let highest = 0;
  for (const id of ids) {
    const match = pattern.exec(id);
    if (match !== null) highest = Math.max(highest, Number(match[1]));
  }
  let n = highest + 1;
  while (ids.has(`${prefix}${String(n).padStart(pad, "0")}`)) n++;
  return `${prefix}${String(n).padStart(pad, "0")}`;
}

export const nextWallId = (doc: SceneDocument): string => nextId(doc, "W-");

export function defaultWallMaterial(doc: SceneDocument, level: Level | undefined): string | null {
  const counts = new Map<string, number>();
  for (const wall of level?.walls ?? []) counts.set(wall.material, (counts.get(wall.material) ?? 0) + 1);
  let best: string | null = null;
  let most = 0;
  for (const [material, count] of counts) {
    if (count > most && doc.materials[material] !== undefined) {
      best = material;
      most = count;
    }
  }
  return best ?? Object.keys(doc.materials)[0] ?? null;
}

export interface WallOptions {
  thickness: number;
  height: number | null;
  material: string;
}

export function makeWall(id: string, start: Pt, end: Pt, options: WallOptions): Wall {
  return {
    id,
    start: [start[0], start[1]],
    end: [end[0], end[1]],
    thickness: options.thickness,
    material: options.material,
    openings: [],
    ...(options.height === null ? {} : { height: options.height }),
  };
}

export const wallsAt = (walls: readonly Wall[], point: Pt): Wall[] =>
  walls.filter((w) => samePoint(w.start, point) || samePoint(w.end, point));

export function moveCorner(walls: Wall[], from: Pt, to: Pt): string[] {
  const moved: string[] = [];
  for (const wall of walls) {
    let hit = false;
    if (samePoint(wall.start, from)) {
      wall.start = [to[0], to[1]];
      hit = true;
    }
    if (samePoint(wall.end, from)) {
      wall.end = [to[0], to[1]];
      hit = true;
    }
    if (hit) moved.push(wall.id);
  }
  return moved;
}
