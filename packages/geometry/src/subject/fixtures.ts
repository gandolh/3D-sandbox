import { degToRad, type Fixture, FLOOR_FINISH, itemAt, type Level, type Room } from "@solstice/schema";
import * as THREE from "three";
import { ensureStandardAttributes } from "../attributes.js";
import { mergeSimple } from "../context/scatter.js";

const GROOVE = 0.003;
const FRONT = 0.018;
const PANEL = 0.018;
const PLINTH = 0.1;
const PLINTH_SET_BACK = 0.06;
const WORKTOP = 0.04;
const OVERHANG = 0.02;
const DOOR_WIDEST = 0.6;
const WORKTOP_LINE = 0.9;

export const BED_HEADBOARD = 1;

type Part = THREE.BufferGeometry;

interface Parts {
  body: Part[];
  finish: Part[];
}

export interface FixtureGeometry {
  body: THREE.BufferGeometry;
  finish: THREE.BufferGeometry | null;
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Part {
  const geometry = new THREE.BoxGeometry(Math.max(x1 - x0, 1e-4), Math.max(y1 - y0, 1e-4), Math.max(z1 - z0, 1e-4));
  return geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

function fit(geometry: Part, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Part {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox ?? new THREE.Box3();
  const span = (lo: number, hi: number) => Math.max(hi - lo, 1e-9);
  geometry.translate(-b.min.x, -b.min.y, -b.min.z);
  geometry.scale(
    span(x0, x1) / span(b.min.x, b.max.x),
    span(y0, y1) / span(b.min.y, b.max.y),
    span(z0, z1) / span(b.min.z, b.max.z),
  );
  return geometry.translate(x0, y0, z0);
}

function prism(shape: THREE.Shape, y0: number, y1: number, curveSegments = 6): Part {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments });
  geometry.rotateX(Math.PI / 2);
  return geometry.translate(0, y1, 0);
}

function roundedRect<P extends THREE.Path>(x0: number, x1: number, z0: number, z1: number, radius: number, into: P): P {
  const r = Math.max(0, Math.min(radius, (x1 - x0) / 2, (z1 - z0) / 2) * 0.999);
  into.moveTo(x0 + r, z0);
  into.lineTo(x1 - r, z0);
  if (r > 0) into.quadraticCurveTo(x1, z0, x1, z0 + r);
  into.lineTo(x1, z1 - r);
  if (r > 0) into.quadraticCurveTo(x1, z1, x1 - r, z1);
  into.lineTo(x0 + r, z1);
  if (r > 0) into.quadraticCurveTo(x0, z1, x0, z1 - r);
  into.lineTo(x0, z0 + r);
  if (r > 0) into.quadraticCurveTo(x0, z0, x0 + r, z0);
  return into;
}

function softBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, radius: number): Part {
  const r = Math.min(radius, (x1 - x0) / 2.5, (y1 - y0) / 2.5, (z1 - z0) / 2.5);
  if (r < 0.002) return box(x0, x1, y0, y1, z0, z1);
  const shape = roundedRect(x0 + r, x1 - r, z0 + r, z1 - r, r, new THREE.Shape());
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: y1 - y0 - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geometry.rotateX(Math.PI / 2);
  return fit(geometry, x0, x1, y0, y1, z0, z1);
}

function lathe(profile: readonly (readonly [number, number])[], segments: number): Part {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

function doors(width: number, face: number, front: number, rows: readonly number[]): Part[] {
  const columns = Math.max(1, Math.ceil(width / DOOR_WIDEST - 1e-9));
  const cell = width / columns;
  const gap = Math.min(GROOVE, cell / 4);
  const out: Part[] = [];
  for (let i = 0; i < columns; i++) {
    for (let k = 1; k < rows.length; k++) {
      const low = itemAt(rows, k - 1) + (k > 1 ? gap / 2 : 0);
      const high = itemAt(rows, k) - (k < rows.length - 1 ? gap / 2 : 0);
      out.push(box(-width / 2 + i * cell + gap / 2, -width / 2 + (i + 1) * cell - gap / 2, low, high, face, front));
    }
  }
  return out;
}

interface Carcass {
  width: number;
  depth: number;
  front: number;
  plinth: number;
  top: number;
  rows: readonly number[];
  open?: boolean;
}

function carcass({ width, depth, front, plinth, top, rows, open = false }: Carcass): Part[] {
  const back = -depth / 2;
  const face = front - Math.min(FRONT, (front - back) / 4);
  const out: Part[] = [];
  if (plinth > 0) out.push(box(-width / 2, width / 2, 0, plinth, back, face - Math.min(PLINTH_SET_BACK, depth / 5)));
  if (open) {
    const panel = Math.min(PANEL, width / 6, depth / 6);
    out.push(
      box(-width / 2, -width / 2 + panel, plinth, top, back, face),
      box(width / 2 - panel, width / 2, plinth, top, back, face),
      box(-width / 2 + panel, width / 2 - panel, plinth, top, back, back + panel),
      box(-width / 2 + panel, width / 2 - panel, plinth, plinth + panel, back + panel, face),
    );
  } else {
    out.push(box(-width / 2, width / 2, plinth, top, back, face));
  }
  out.push(...doors(width, face, front, rows));
  return out;
}

function baseUnits({ width: w, depth: d, height: h }: Fixture): Parts {
  const plinth = Math.min(PLINTH, h / 5);
  const worktop = Math.min(WORKTOP, h / 10);
  const front = d / 2 - Math.min(OVERHANG, d / 10);
  const top = h - worktop;
  return {
    body: carcass({ width: w, depth: d, front, plinth, top, rows: [plinth, top - Math.min(GROOVE, top / 10)] }),
    finish: [box(-w / 2, w / 2, top, h, -d / 2, d / 2)],
  };
}

function wallUnits({ width: w, depth: d, height: h }: Fixture): Parts {
  return { body: carcass({ width: w, depth: d, front: d / 2, plinth: 0, top: h, rows: [0, h] }), finish: [] };
}

function tallUnit({ width: w, depth: d, height: h }: Fixture): Parts {
  const plinth = Math.min(PLINTH, h / 10);
  const split = h >= 1.6 ? WORKTOP_LINE : plinth + (h - plinth) / 2;
  return { body: carcass({ width: w, depth: d, front: d / 2, plinth, top: h, rows: [plinth, split, h] }), finish: [] };
}

function wardrobe({ width: w, depth: d, height: h }: Fixture): Parts {
  const plinth = Math.min(PLINTH, h / 10);
  return { body: carcass({ width: w, depth: d, front: d / 2, plinth, top: h, rows: [plinth, h] }), finish: [] };
}

function bed({ width: w, depth: d, height: h }: Fixture): Parts {
  const headboard = Math.min(0.06, d / 10);
  const head = -d / 2 + headboard;
  const mattress = Math.min(0.2, h * 0.4);
  const base = h - mattress;
  const quilt = Math.min(0.03, h / 10);
  const pillowZone = Math.min(0.6, (d - headboard) * 0.3);
  const fold = -d / 2 + headboard + pillowZone;
  const inset = Math.min(0.02, w / 20);
  const pillowWidth = Math.max(w / 2 - 0.1, w * 0.3);
  const pillowDepth = Math.max(Math.min(0.45, pillowZone - 0.08), pillowZone / 2);
  const pillowHeight = Math.min(0.13, h / 3);
  const pillowBack = head + Math.min(0.05, pillowZone / 8);
  const pillows = [-1, 1].map((side) =>
    softBox(
      (side * w) / 4 - pillowWidth / 2,
      (side * w) / 4 + pillowWidth / 2,
      h - 0.01,
      h - 0.01 + pillowHeight,
      pillowBack,
      pillowBack + pillowDepth,
      0.05,
    ),
  );
  return {
    body: [box(-w / 2, w / 2, 0, base, head, d / 2), box(-w / 2, w / 2, 0, Math.max(BED_HEADBOARD, h), -d / 2, head)],
    finish: [
      softBox(-w / 2 + inset, w / 2 - inset, base, h, head + inset / 2, d / 2 - inset, 0.04),
      softBox(-w / 2, w / 2, base + mattress * 0.3, h + quilt, fold, d / 2, 0.03),
      softBox(-w / 2, w / 2, h + quilt, h + 2 * quilt, fold, fold + Math.min(0.3, (d / 2 - fold) / 3), 0.012),
      ...pillows,
    ],
  };
}

function bath({ width: w, depth: d, height: h }: Fixture): Parts {
  const rim = Math.min(0.06, w / 4, d / 4);
  const floor = Math.min(0.15, h * 0.3);
  const outline = new THREE.Shape();
  outline.moveTo(-w / 2, -d / 2);
  outline.lineTo(w / 2, -d / 2);
  outline.lineTo(w / 2, d / 2);
  outline.lineTo(-w / 2, d / 2);
  outline.closePath();
  outline.holes.push(roundedRect(-w / 2 + rim, w / 2 - rim, -d / 2 + rim, d / 2 - rim, 0.18, new THREE.Path()));
  return {
    body: [prism(outline, 0, h), box(-w / 2 + rim, w / 2 - rim, 0, floor, -d / 2 + rim, d / 2 - rim)],
    finish: [],
  };
}

function shower({ width: w, depth: d, height: h }: Fixture): Parts {
  const tray = Math.min(0.05, h / 2);
  const glass = Math.min(0.008, d / 20);
  const panel = Math.max(w - 0.6, w / 2);
  return {
    body: [box(-w / 2, w / 2, 0, tray, -d / 2, d / 2)],
    finish: [box(-w / 2, -w / 2 + panel, tray, h, d / 2 - glass, d / 2)],
  };
}

function wc({ width: w, depth: d, height: h }: Fixture): Parts {
  const seat = h / 2;
  const lid = Math.min(0.04, seat / 10);
  const cistern = Math.min(0.18, d * 0.3);
  const rim = seat - lid;
  const pan = lathe(
    [
      [0.6, 0],
      [0.58, rim * 0.2],
      [0.64, rim * 0.5],
      [0.82, rim * 0.75],
      [0.96, rim * 0.9],
      [1, rim],
      [0, rim],
    ],
    20,
  ).scale(w / 2, 1, d / 2);
  const cover = new THREE.CylinderGeometry(1, 1, lid, 24)
    .scale((w / 2) * 0.98, 1, (d / 2) * 0.97)
    .translate(0, rim + lid / 2, 0);
  return {
    body: [pan, cover, softBox(-w / 2, w / 2, seat - lid / 2, h, -d / 2, -d / 2 + cistern, 0.02)],
    finish: [],
  };
}

function basin({ width: w, depth: d, height: h }: Fixture): Parts {
  const top = Math.min(0.05, h / 10);
  const plinth = Math.min(PLINTH, h / 5);
  const front = d / 2 - Math.min(OVERHANG, d / 10);
  const under = h - top;
  const cabinet = carcass({
    width: w,
    depth: d,
    front,
    plinth,
    top: under,
    rows: [plinth, under - Math.min(GROOVE, under / 10)],
    open: true,
  });

  const outline = new THREE.Shape();
  outline.moveTo(-w / 2, -d / 2);
  outline.lineTo(w / 2, -d / 2);
  outline.lineTo(w / 2, d / 2);
  outline.lineTo(-w / 2, d / 2);
  outline.closePath();

  const ax = Math.min(0.21, w / 2 - 0.07);
  const az = Math.min(0.15, d / 2 - 0.06);
  if (ax < 0.01 || az < 0.01) return { body: [box(-w / 2, w / 2, under, h, -d / 2, d / 2)], finish: cabinet };

  const centre = Math.min(0.03, d / 2 - az - 0.03);
  outline.holes.push(new THREE.Path().absellipse(0, centre, ax, az, 0, Math.PI * 2, false, 0));
  const depth = Math.min(0.14, under * 0.5);
  const bowl = lathe(
    [
      [1, 0],
      [0.9, -0.45 * depth],
      [0.7, -0.72 * depth],
      [0.38, -0.93 * depth],
      [0, -depth],
    ],
    24,
  )
    .scale(ax, 1, az)
    .translate(0, h, centre);
  return { body: [prism(outline, under, h, 24), bowl], finish: cabinet };
}

function rug({ width: w, depth: d, height: h }: Fixture): Parts {
  return { body: [box(-w / 2, w / 2, 0, h, -d / 2, d / 2)], finish: [] };
}

const KINDS: Record<Fixture["kind"], (fixture: Fixture) => Parts> = {
  "base-units": baseUnits,
  "wall-units": wallUnits,
  "tall-unit": tallUnit,
  wardrobe,
  bed,
  bath,
  shower,
  wc,
  basin,
  rug,
};

export function buildFixture(fixture: Fixture): FixtureGeometry {
  const parts = KINDS[fixture.kind](fixture);
  const place = (list: Part[]): THREE.BufferGeometry => {
    const merged = mergeSimple(list);
    for (const part of list) part.dispose();
    merged.rotateY(degToRad(fixture.rotationY));
    return merged.translate(...fixture.position);
  };
  return { body: place(parts.body), finish: parts.finish.length === 0 ? null : place(parts.finish) };
}

export function buildFloor(room: Room, level: Level): THREE.BufferGeometry {
  const y = level.elevation + FLOOR_FINISH;
  const contour = room.polygon.map(([x, z]) => new THREE.Vector2(x, z));
  const positions: number[] = [];
  for (const face of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const a = itemAt(contour, itemAt(face, 0));
    let b = itemAt(contour, itemAt(face, 1));
    let c = itemAt(contour, itemAt(face, 2));
    if ((b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) positions.push(p.x, y, p.y);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(
      Array.from({ length: positions.length }, (_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  return ensureStandardAttributes(geometry);
}
