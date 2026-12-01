import type { Wall } from "@solstice/schema";

export type Pt = readonly [number, number];

export type SnapKind = "end" | "middle" | "on-wall" | "grid" | "angle" | "free";

export const SNAP_LABEL: Record<SnapKind, string> = {
  end: "End",
  middle: "Middle",
  "on-wall": "On wall",
  grid: "Grid",
  angle: "Angle",
  free: "",
};

export interface Snap {
  point: [number, number];
  kind: SnapKind;
  wallId?: string;
  ortho: boolean;
  direction?: [number, number];
  bearing?: number;
}

export interface SnapOptions {
  from?: Pt | null;
  shift?: boolean;
  gridStep: number;
  tolerancePx?: number;
  ignore?: ReadonlySet<string>;
}

export const SNAP_TOLERANCE_PX = 10;
export const ANGLE_STEP = 15;
export const ANGLE_APERTURE = 3;

export function directionOf(bearing: number): [number, number] {
  const rad = (bearing * Math.PI) / 180;
  const tidy = (v: number): number => {
    const r = Math.round(v * 1e12) / 1e12;
    return Object.is(r, -0) ? 0 : r;
  };
  return [tidy(Math.sin(rad)), tidy(-Math.cos(rad))];
}

export function bearingOf(a: Pt, b: Pt): number {
  return ((Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI + 360) % 360;
}

export const toCentimetre = (v: number): number => {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
};

export const clean = (v: number): number => {
  const r = Math.round(v * 1e9) / 1e9;
  return Object.is(r, -0) ? 0 : r;
};

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function nearestOnWall(wall: Pick<Wall, "start" | "end">, p: Pt): [number, number] {
  const [ax, az] = wall.start;
  const [bx, bz] = wall.end;
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return [ax, az];
  const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / len2));
  return [ax + dx * t, az + dz * t];
}

const withDirection = (snap: Omit<Snap, "direction" | "bearing">, from: Pt | null | undefined): Snap => {
  if (from === null || from === undefined || dist(from, snap.point) < 1e-9) return snap;
  const d = dist(from, snap.point);
  return {
    ...snap,
    direction: [(snap.point[0] - from[0]) / d, (snap.point[1] - from[1]) / d],
    bearing: bearingOf(from, snap.point),
  };
};

export function snapPoint(pointer: Pt, walls: readonly Wall[], scale: number, options: SnapOptions): Snap {
  const tol = (options.tolerancePx ?? SNAP_TOLERANCE_PX) / scale;
  const { ignore } = options;
  const candidates = ignore === undefined ? walls : walls.filter((w) => !ignore.has(w.id));
  const from = options.from ?? null;
  const grid = options.gridStep;

  if (options.shift === true && from !== null) return ortho(pointer, candidates, from, tol, grid);

  let best: { d: number; snap: Omit<Snap, "direction" | "bearing"> } | null = null;
  const offer = (d: number, snap: Omit<Snap, "direction" | "bearing">): void => {
    if (d <= tol && (best === null || d < best.d)) best = { d, snap };
  };
  for (const wall of candidates) {
    for (const end of [wall.start, wall.end]) {
      offer(dist(pointer, end), { point: [end[0], end[1]], kind: "end", wallId: wall.id, ortho: false });
    }
  }
  if (best !== null) return withDirection((best as { snap: Snap }).snap, from);

  for (const wall of candidates) {
    const mid: [number, number] = [(wall.start[0] + wall.end[0]) / 2, (wall.start[1] + wall.end[1]) / 2];
    offer(dist(pointer, mid), { point: mid, kind: "middle", wallId: wall.id, ortho: false });
  }
  if (best !== null) return withDirection((best as { snap: Snap }).snap, from);

  for (const wall of candidates) {
    const on = nearestOnWall(wall, pointer);
    offer(dist(pointer, on), { point: on, kind: "on-wall", wallId: wall.id, ortho: false });
  }
  if (best !== null) return withDirection((best as { snap: Snap }).snap, from);

  const gx = Math.round(pointer[0] / grid) * grid;
  const gz = Math.round(pointer[1] / grid) * grid;
  const g: [number, number] = [clean(gx), clean(gz)];
  if (dist(pointer, g) <= tol) return withDirection({ point: g, kind: "grid", ortho: false }, from);

  if (from !== null && dist(from, pointer) > 1e-9) {
    const raw = bearingOf(from, pointer);
    const snapped = Math.round(raw / ANGLE_STEP) * ANGLE_STEP;
    let delta = Math.abs(raw - snapped);
    if (delta > 180) delta = 360 - delta;
    if (delta <= ANGLE_APERTURE) {
      const bearing = snapped % 360;
      const direction = directionOf(bearing);
      const along = toCentimetre((pointer[0] - from[0]) * direction[0] + (pointer[1] - from[1]) * direction[1]);
      if (along > 0) {
        return {
          point: [clean(from[0] + direction[0] * along), clean(from[1] + direction[1] * along)],
          kind: "angle",
          ortho: false,
          direction,
          bearing,
        };
      }
    }
  }

  return withDirection(
    { point: [toCentimetre(pointer[0]), toCentimetre(pointer[1])], kind: "free", ortho: false },
    from,
  );
}

function ortho(pointer: Pt, walls: readonly Wall[], from: Pt, tol: number, grid: number): Snap {
  const horizontal = Math.abs(pointer[0] - from[0]) >= Math.abs(pointer[1] - from[1]);
  const axis = horizontal ? 0 : 1;
  const held = horizontal ? 1 : 0;
  const onLine = (free: number): [number, number] => (horizontal ? [free, from[1]] : [from[0], free]);
  const q = onLine(pointer[axis]);

  const finish = (free: number, kind: SnapKind, wallId?: string): Snap => {
    const point = onLine(free);
    const sign = Math.sign(free - from[axis]);
    const direction: [number, number] = horizontal ? [sign, 0] : [0, sign];
    const snap: Snap = { point, kind, ortho: true, ...(wallId === undefined ? {} : { wallId }) };
    if (sign === 0) return snap;
    return { ...snap, direction, bearing: horizontal ? (sign > 0 ? 90 : 270) : sign > 0 ? 180 : 0 };
  };

  let best: { d: number; free: number; kind: SnapKind; wallId: string } | null = null;
  const offer = (pt: Pt, kind: SnapKind, wallId: string): void => {
    const d = dist(q, onLine(pt[axis]));
    const off = Math.abs(pt[held] - from[held]);
    if (d <= tol && off <= tol && (best === null || d < best.d)) best = { d, free: pt[axis], kind, wallId };
  };
  for (const wall of walls) {
    offer(wall.start, "end", wall.id);
    offer(wall.end, "end", wall.id);
  }
  if (best === null) {
    for (const wall of walls) {
      offer([(wall.start[0] + wall.end[0]) / 2, (wall.start[1] + wall.end[1]) / 2], "middle", wall.id);
    }
  }
  if (best !== null) {
    const b = best as { free: number; kind: SnapKind; wallId: string };
    return finish(b.free, b.kind, b.wallId);
  }

  const g = clean(Math.round(q[axis] / grid) * grid);
  if (Math.abs(g - q[axis]) <= tol) return finish(g, "grid");
  return finish(toCentimetre(q[axis]), "free");
}
