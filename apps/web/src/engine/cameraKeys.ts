const DOWN_CODES: ReadonlySet<string> = new Set(["ControlLeft", "ControlRight"]);
const SHIFT_CODES: ReadonlySet<string> = new Set(["ShiftLeft", "ShiftRight"]);
const LETTER_CODES: ReadonlySet<string> = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ"]);

export const FLY_CODES: ReadonlySet<string> = new Set([...LETTER_CODES, "Space", ...DOWN_CODES, ...SHIFT_CODES]);

export const SPEED = 4;
export const FAST_FACTOR = 3;
export const WALK_SPEED = 2;
export const WALK_FAST_FACTOR = 2;
export const MAX_DELTA_SECONDS = 0.1;
export const MIN_EYE_HEIGHT = 0.2;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

const held = (keys: ReadonlySet<string>, ...codes: string[]): boolean => codes.some((code) => keys.has(code));

export function flyDelta(keys: ReadonlySet<string>, yaw: number, deltaSeconds: number): Vec3 {
  const ahead = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  const right = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  const rise = (held(keys, "Space", "KeyE") ? 1 : 0) - (held(keys, "KeyQ", "ControlLeft", "ControlRight") ? 1 : 0);
  if (ahead === 0 && right === 0 && rise === 0) return ZERO;

  const dir = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const side = { x: -dir.z, z: dir.x };

  const fast = held(keys, ...SHIFT_CODES) ? FAST_FACTOR : 1;
  const step = SPEED * fast * Math.min(Math.max(deltaSeconds, 0), MAX_DELTA_SECONDS);

  const x = dir.x * ahead + side.x * right;
  const z = dir.z * ahead + side.z * right;
  const norm = Math.hypot(x, rise, z);
  return { x: (x / norm) * step, y: (rise / norm) * step, z: (z / norm) * step };
}

export function walkDelta(keys: ReadonlySet<string>, yaw: number, deltaSeconds: number): { x: number; z: number } {
  const ahead = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
  const right = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
  if (ahead === 0 && right === 0) return { x: 0, z: 0 };

  const dir = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const side = { x: -dir.z, z: dir.x };
  const fast = held(keys, ...SHIFT_CODES) ? WALK_FAST_FACTOR : 1;
  const step = WALK_SPEED * fast * Math.min(Math.max(deltaSeconds, 0), MAX_DELTA_SECONDS);

  const x = dir.x * ahead + side.x * right;
  const z = dir.z * ahead + side.z * right;
  const norm = Math.hypot(x, z);
  return { x: (x / norm) * step, z: (z / norm) * step };
}

export function walkIntent(keys: ReadonlySet<string>): { jump: boolean; crouch: boolean } {
  return { jump: keys.has("Space"), crouch: held(keys, ...DOWN_CODES) };
}

export function aboveGround(y: number): number {
  return Math.max(y, MIN_EYE_HEIGHT);
}

export function isDownKey(code: string): boolean {
  return DOWN_CODES.has(code);
}

export interface FlyKeyEvent {
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

export interface WalkKeyEvent extends FlyKeyEvent {
  repeat: boolean;
}

export interface KeyContext {
  editsText: boolean;
  takesSpace: boolean;
  takesLetters: boolean;
  planOpen: boolean;
}

export function startsFly(event: FlyKeyEvent, context: KeyContext): boolean {
  if (!FLY_CODES.has(event.code) || context.planOpen || context.editsText) return false;
  if (event.altKey || event.metaKey) return false;
  if (event.ctrlKey && !DOWN_CODES.has(event.code) && !SHIFT_CODES.has(event.code)) return false;
  if (LETTER_CODES.has(event.code) && context.takesLetters) return false;
  return !(event.code === "Space" && context.takesSpace);
}

export function togglesWalk(event: WalkKeyEvent, context: KeyContext): boolean {
  if (event.code !== "KeyG" || event.repeat) return false;
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  return !context.editsText && !context.planOpen && !context.takesLetters;
}
