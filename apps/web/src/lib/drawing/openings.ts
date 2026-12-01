import {
  DEFAULTS,
  type Opening,
  RULES,
  resolveEntities,
  type SceneDocument,
  type Wall,
  wallLength,
} from "@solstice/schema";
import { clean, nearestOnWall, type Pt, SNAP_TOLERANCE_PX } from "./snap.js";
import { nextId } from "./walls.js";

export const OFFSET_STEP = 0.05;

export interface OpeningSize {
  width: number;
  height: number;
  sill: number;
}

export const DEFAULT_SIZES: Record<Opening["kind"], OpeningSize> = {
  door: { width: 0.9, height: 2.1, sill: 0 },
  window: { width: 1.2, height: 1.2, sill: 0.9 },
};

export interface WallHit {
  wall: Wall;
  along: number;
  length: number;
}

export function wallUnder(walls: readonly Wall[], pointer: Pt, scale: number): WallHit | null {
  let best: { hit: WallHit; d: number } | null = null;
  for (const wall of walls) {
    const length = wallLength(wall);
    if (length < 1e-6) continue;
    const foot = nearestOnWall(wall, pointer);
    const d = Math.hypot(pointer[0] - foot[0], pointer[1] - foot[1]);
    if (d > wall.thickness / 2 + SNAP_TOLERANCE_PX / scale) continue;
    const along = Math.hypot(foot[0] - wall.start[0], foot[1] - wall.start[1]);
    if (best === null || d < best.d) best = { hit: { wall, along, length }, d };
  }
  return best?.hit ?? null;
}

export function offsetAt(hit: WallHit, width: number, scale: number): { offset: number; centred: boolean } {
  const centre = hit.length / 2;
  if (Math.abs(hit.along - centre) <= SNAP_TOLERANCE_PX / scale) {
    return { offset: clean(centre - width / 2), centred: true };
  }
  return { offset: clean(Math.round((hit.along - width / 2) / OFFSET_STEP) * OFFSET_STEP), centred: false };
}

export function offsetFromTyped(hit: WallHit, width: number, distance: number): number {
  return hit.along <= hit.length / 2 ? clean(distance) : clean(hit.length - distance - width);
}

export const nextOpeningId = (doc: SceneDocument, kind: Opening["kind"]): string =>
  nextId(doc, kind === "door" ? "d-" : "w-", 1);

const OPENING_RULES = new Set(["opening-fits-wall", "opening-fits-height", "openings-do-not-overlap"]);

export function openingProblems(
  doc: SceneDocument,
  levelId: string,
  wallId: string,
  candidate: Opening,
  replacing?: string,
): string[] {
  const trial: SceneDocument = {
    ...doc,
    subject: {
      ...doc.subject,
      levels: doc.subject.levels.map((level) =>
        level.id !== levelId
          ? level
          : {
              ...level,
              walls: level.walls.map((wall) =>
                wall.id !== wallId
                  ? wall
                  : { ...wall, openings: [...wall.openings.filter((o) => o.id !== replacing), candidate] },
              ),
            },
      ),
    },
  };
  const options = {
    knownAssets: undefined,
    knownMaterials: undefined,
    minOpeningEdgeMargin: DEFAULTS.minOpeningEdgeMargin,
    maxScatterInstances: DEFAULTS.maxScatterInstances,
    scatterErrorMultiple: DEFAULTS.scatterErrorMultiple,
  };
  return RULES.filter((rule) => OPENING_RULES.has(rule.name))
    .flatMap((rule) => rule.run(trial, options))
    .filter((f) => f.severity === "error" && resolveEntities(trial, f.path).includes(candidate.id))
    .map((f) => f.message);
}
