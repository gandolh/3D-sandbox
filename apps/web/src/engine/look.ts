import { FAST_FACTOR, type Vec3 } from "./cameraKeys.js";

const DEGREE = Math.PI / 180;

export const LOOK_RADIANS_PER_PIXEL = 0.25 * DEGREE;
export const MAX_PITCH = 89 * DEGREE;
export const CLICK_SLOP_PX = 4;
export const WHEEL_STEP_METRES = 0.5;
export const PIXELS_PER_NOTCH = 100;
export const MAX_NOTCHES_PER_EVENT = 3;
export const PAN_METRES_PER_PIXEL = 0.02;
export const PINCH_METRES_PER_PIXEL = 0.02;

const LINE_PIXELS = PIXELS_PER_NOTCH / 3;
const DOM_DELTA_LINE = 1;
const DOM_DELTA_PAGE = 2;

export interface Look {
  yaw: number;
  pitch: number;
}

export interface Point {
  x: number;
  y: number;
}

export function clampPitch(pitch: number): number {
  return Math.min(MAX_PITCH, Math.max(-MAX_PITCH, pitch));
}

function wrap(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function turn(look: Look, dx: number, dy: number): Look {
  return {
    yaw: wrap(look.yaw + dx * LOOK_RADIANS_PER_PIXEL),
    pitch: clampPitch(look.pitch + dy * LOOK_RADIANS_PER_PIXEL),
  };
}

export function lookFrom(from: Vec3, to: Vec3): Look | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const flat = Math.hypot(dx, dz);
  if (flat < 1e-9 && Math.abs(dy) < 1e-9) return null;
  return { yaw: Math.atan2(-dx, -dz), pitch: clampPitch(Math.atan2(dy, flat)) };
}

export function forwardOf(look: Look): Vec3 {
  const flat = Math.cos(look.pitch);
  return { x: -Math.sin(look.yaw) * flat, y: Math.sin(look.pitch), z: -Math.cos(look.yaw) * flat };
}

export function rightOf(look: Look): Vec3 {
  return { x: Math.cos(look.yaw), y: 0, z: -Math.sin(look.yaw) };
}

export function upOf(look: Look): Vec3 {
  const lift = Math.sin(look.pitch);
  return { x: Math.sin(look.yaw) * lift, y: Math.cos(look.pitch), z: Math.cos(look.yaw) * lift };
}

const scaled = (v: Vec3, by: number): Vec3 => ({ x: v.x * by, y: v.y * by, z: v.z * by });

export function panDelta(look: Look, dx: number, dy: number): Vec3 {
  const right = rightOf(look);
  const up = upOf(look);
  const across = -dx * PAN_METRES_PER_PIXEL;
  const lift = dy * PAN_METRES_PER_PIXEL;
  return { x: right.x * across + up.x * lift, y: right.y * across + up.y * lift, z: right.z * across + up.z * lift };
}

export function along(look: Look, metres: number): Vec3 {
  return scaled(forwardOf(look), metres);
}

export interface WheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  shiftKey: boolean;
}

export function wheelMetres(event: WheelInput): number {
  const raw = event.deltaY !== 0 ? event.deltaY : event.shiftKey ? event.deltaX : 0;
  const unit =
    event.deltaMode === DOM_DELTA_LINE ? LINE_PIXELS : event.deltaMode === DOM_DELTA_PAGE ? PIXELS_PER_NOTCH : 1;
  const notches = Math.min(MAX_NOTCHES_PER_EVENT, Math.max(-MAX_NOTCHES_PER_EVENT, (raw * unit) / PIXELS_PER_NOTCH));
  return -notches * WHEEL_STEP_METRES * (event.shiftKey ? FAST_FACTOR : 1);
}

export function isClick(start: Point, end: Point): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) < CLICK_SLOP_PX;
}

export interface TwoFingerStep {
  dx: number;
  dy: number;
  metres: number;
}

export function twoFingerStep(before: readonly [Point, Point], after: readonly [Point, Point]): TwoFingerStep {
  const mid = (pair: readonly [Point, Point]): Point => ({
    x: (pair[0].x + pair[1].x) / 2,
    y: (pair[0].y + pair[1].y) / 2,
  });
  const spread = (pair: readonly [Point, Point]): number => Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
  const from = mid(before);
  const to = mid(after);
  return {
    dx: to.x - from.x,
    dy: to.y - from.y,
    metres: (spread(after) - spread(before)) * PINCH_METRES_PER_PIXEL,
  };
}
