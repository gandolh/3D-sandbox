export const FLY_CODES: ReadonlySet<string> = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "KeyQ",
  "ShiftLeft",
  "ShiftRight",
]);

export const SPEED_PER_DISTANCE = 0.6;
export const FAST_FACTOR = 3;
export const MIN_DISTANCE = 0.5;
export const MAX_DELTA_SECONDS = 0.1;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

function flatten(v: Vec3): { x: number; z: number } | null {
  const length = Math.hypot(v.x, v.z);
  if (length < 1e-6) return null;
  return { x: v.x / length, z: v.z / length };
}

export function flyDelta(
  keys: ReadonlySet<string>,
  view: { forward: Vec3; up: Vec3 },
  distanceToTarget: number,
  deltaSeconds: number,
): Vec3 {
  const ahead = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  const right = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  const rise = (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0);
  if (ahead === 0 && right === 0 && rise === 0) return ZERO;

  const dir = flatten(view.forward) ?? flatten(view.up) ?? { x: 0, z: -1 };
  const side = { x: -dir.z, z: dir.x };

  const fast = keys.has("ShiftLeft") || keys.has("ShiftRight") ? FAST_FACTOR : 1;
  const step =
    SPEED_PER_DISTANCE *
    Math.max(distanceToTarget, MIN_DISTANCE) *
    fast *
    Math.min(Math.max(deltaSeconds, 0), MAX_DELTA_SECONDS);

  const x = dir.x * ahead + side.x * right;
  const z = dir.z * ahead + side.z * right;
  const flat = Math.hypot(x, z);
  const norm = Math.hypot(flat, rise) || 1;
  return { x: (x / norm) * step, y: (rise / norm) * step, z: (z / norm) * step };
}

export function startsFly(event: { code: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  return FLY_CODES.has(event.code) && !event.ctrlKey && !event.altKey && !event.metaKey;
}
