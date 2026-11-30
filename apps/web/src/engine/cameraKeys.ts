/**
 * Fly keys for the viewport camera: which held keys mean which move, and how far
 * one frame of holding them goes. Pure, so the engine only has to apply the result.
 */

/** The fly keys, by `KeyboardEvent.code`, so the layout (QWERTY or AZERTY) does not matter. */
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

/** Distances per second, as a fraction of the distance to the orbit target. */
export const SPEED_PER_DISTANCE = 0.6;
/** Shift's multiplier. */
export const FAST_FACTOR = 3;
/** Closer than this, the target counts as this far, so a step never shrinks to nothing. */
export const MIN_DISTANCE = 0.5;
/** A long frame (a background tab) must not throw the camera across the scene. */
export const MAX_DELTA_SECONDS = 0.1;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/** The horizontal part of a direction, unit length, or null when it points (nearly) straight up or down. */
function flatten(v: Vec3): { x: number; z: number } | null {
  const length = Math.hypot(v.x, v.z);
  if (length < 1e-6) return null;
  return { x: v.x / length, z: v.z / length };
}

/**
 * How far the camera and its orbit target move this frame.
 *
 * `forward` is the view direction and `up` the camera's up vector, both in world space. W and S go along
 * `forward` flattened onto the ground; looking straight down, the camera's up vector stands in for it. A and
 * D strafe to the right of that, E goes up and Q down. Opposite keys cancel. Two keys at once move on both
 * axes, scaled so a diagonal is no faster than a straight line.
 */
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
  // Right of the heading in a Y-up, right-handed world: (x, z) turns to (-z, x).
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

/** Should this keydown start a fly move? Not with Ctrl, Alt or Meta held, and not while a text field has it. */
export function startsFly(event: { code: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  return FLY_CODES.has(event.code) && !event.ctrlKey && !event.altKey && !event.metaKey;
}
