import type { Fixture, Level } from "../document.js";
import type { Plan } from "../geometry.js";
import type { M } from "../units.js";
import { degToRad } from "../units.js";

export const FLOOR_FINISH: M = 0.01;

const BELOW_FLOOR: M = 0.05;

export type FixturePlace = Pick<Fixture, "position" | "rotationY" | "width" | "depth">;

export function fixtureFootprint(fixture: FixturePlace): Plan[] {
  const yaw = degToRad(fixture.rotationY);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const [x, , z] = fixture.position;
  const w = fixture.width / 2;
  const d = fixture.depth / 2;
  const corners: [number, number][] = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
  return corners.map(([lx, lz]) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos]);
}

export function fixtureLevel<L extends Pick<Level, "elevation" | "height">>(
  levels: readonly L[],
  fixture: Pick<Fixture, "position">,
): L | undefined {
  const y = fixture.position[1];
  let found: L | undefined;
  for (const level of levels) {
    if (y < level.elevation - BELOW_FLOOR || y >= level.elevation + level.height) continue;
    if (found === undefined || level.elevation > found.elevation) found = level;
  }
  return found;
}
