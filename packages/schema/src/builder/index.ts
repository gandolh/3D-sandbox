import { itemAt } from "../item-at.js";
import type { SceneDocumentInput } from "../document.js";
import type { Plan } from "../geometry.js";

type WallInput = NonNullable<NonNullable<SceneDocumentInput["subject"]>["levels"]>[number]["walls"];
type OpeningInput = NonNullable<NonNullable<WallInput>[number]["openings"]>[number];
export type WallSpec = NonNullable<WallInput>[number];

export type PlanInput = [number, number];

export function rect(x: number, z: number, width: number, depth: number): PlanInput[] {
  return [
    [x, z + depth],
    [x + width, z + depth],
    [x + width, z],
    [x, z],
  ];
}

export const windowOpening = (
  id: string,
  offset: number,
  width: number,
  height: number,
  sill: number,
): OpeningInput => ({ id, kind: "window", offset, width, height, sill });

export const doorOpening = (id: string, offset: number, width: number, height: number): OpeningInput => ({
  id,
  kind: "door",
  offset,
  width,
  height,
  sill: 0,
});

export function wallsFromFootprint(
  footprint: readonly Plan[],
  options: {
    prefix?: string;
    material: string;
    thickness?: number;
    height?: number;
  },
): WallSpec[] {
  const prefix = options.prefix ?? "W";
  return footprint.map((start, i): WallSpec => {
    const end = itemAt(footprint, (i + 1) % footprint.length);
    const wall: WallSpec = {
      id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
      start: [start[0], start[1]],
      end: [end[0], end[1]],
      material: options.material,
      ...(options.thickness === undefined ? {} : { thickness: options.thickness }),
      ...(options.height === undefined ? {} : { height: options.height }),
    };
    return wall;
  });
}

export function withOpenings(walls: readonly WallSpec[], id: string, openings: readonly OpeningInput[]): WallSpec[] {
  let matched = false;
  const out = walls.map((w) => {
    if (w.id !== id) return w;
    matched = true;
    return { ...w, openings: [...(w.openings ?? []), ...openings] };
  });
  if (!matched) {
    throw new Error(`withOpenings: no wall with id "${id}" (have: ${walls.map((w) => w.id).join(", ")})`);
  }
  return out;
}
