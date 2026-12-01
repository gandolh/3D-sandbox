import { wallCorners } from "@solstice/drawing";
import { bounds, type Wall, wallEnds } from "@solstice/schema";

export interface ViewTransform {
  scale: number;
  originX: number;
  originY: number;
}

export type ScreenPt = readonly [number, number];
export type WorldPt = readonly [number, number];

export const MIN_SCALE = 2;
export const MAX_SCALE = 4000;

const clampScale = (scale: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export const toScreen = (view: ViewTransform, [x, z]: WorldPt): [number, number] => [
  view.originX + x * view.scale,
  view.originY + z * view.scale,
];

export const toWorld = (view: ViewTransform, [sx, sy]: ScreenPt): [number, number] => [
  (sx - view.originX) / view.scale,
  (sy - view.originY) / view.scale,
];

export function zoomAt(view: ViewTransform, at: ScreenPt, factor: number): ViewTransform {
  const world = toWorld(view, at);
  const scale = clampScale(view.scale * factor);
  return { scale, originX: at[0] - world[0] * scale, originY: at[1] - world[1] * scale };
}

export const pan = (view: ViewTransform, dx: number, dy: number): ViewTransform => ({
  ...view,
  originX: view.originX + dx,
  originY: view.originY + dy,
});

export interface Extent {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const EMPTY_EXTENT: Extent = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };

export function fitExtent(extent: Extent, width: number, height: number, padding = 32): ViewTransform {
  const spanX = Math.max(extent.maxX - extent.minX, 1);
  const spanZ = Math.max(extent.maxZ - extent.minZ, 1);
  const usableW = Math.max(width - padding * 2, 1);
  const usableH = Math.max(height - padding * 2, 1);
  const scale = clampScale(Math.min(usableW / spanX, usableH / spanZ));
  const cx = (extent.minX + extent.maxX) / 2;
  const cz = (extent.minZ + extent.maxZ) / 2;
  return { scale, originX: width / 2 - cx * scale, originY: height / 2 - cz * scale };
}

export function visibleExtent(view: ViewTransform, width: number, height: number): Extent {
  const [minX, minZ] = toWorld(view, [0, 0]);
  const [maxX, maxZ] = toWorld(view, [width, height]);
  return { minX, maxX, minZ, maxZ };
}

export const wheelFactor = (deltaY: number): number => Math.exp(-deltaY * 0.0015);

export interface GridTier {
  minor: number;
  major: number;
  minorAlpha: number;
}

export const GRID_MIN_PX = 8;

export function gridTier(scale: number): GridTier {
  let minor = 1;
  while (minor * scale < GRID_MIN_PX && minor < 1e6) minor *= 5;
  const px = minor * scale;
  const minorAlpha = Math.min(1, Math.max(0, (px - GRID_MIN_PX) / GRID_MIN_PX));
  return { minor, major: minor * 5, minorAlpha };
}

export function gridLines(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  const first = Math.ceil(min / step);
  const last = Math.floor(max / step);
  if (last - first > 2000) return out;
  for (let i = first; i <= last; i++) out.push(i * step);
  return out;
}

export function formatMetres(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(2);
}

export function levelExtent(walls: readonly Wall[]): Extent {
  if (walls.length === 0) return EMPTY_EXTENT;
  return bounds(walls.flatMap((w) => wallCorners(w, wallEnds(w, walls))));
}
