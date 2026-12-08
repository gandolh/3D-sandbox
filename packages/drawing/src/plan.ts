import {
  area,
  bounds,
  type Level,
  type Opening,
  type Run,
  type RunPost,
  type SceneDocument,
  verandaPosts,
  type Wall,
  type WallEnds,
  wallEnds,
} from "@solstice/schema";
import { project, type Sheet, wallCorners } from "./geometry.js";
import { openingMark, sweepFlag, wallSolids } from "./linework.js";
import { CUT_HEIGHT, INK, MITER_LIMIT, WEIGHT } from "./style.js";

export interface PlanOptions {
  scale?: number;
  cut?: number;
  margin?: number;
  levelId?: string;
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const n = (v: number): string => (Math.round(v * 100) / 100).toString();

type Point = readonly [number, number];

const insidePolygon = (x: number, z: number, polygon: readonly Point[]): boolean => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i] ?? [0, 0];
    const [xj, zj] = polygon[j] ?? [0, 0];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

const edgeDistance = (x: number, z: number, polygon: readonly Point[]): number => {
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[j] ?? [0, 0];
    const [bx, bz] = polygon[i] ?? [0, 0];
    const [dx, dz] = [bx - ax, bz - az];
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
};

const poleOfInaccessibility = (polygon: readonly Point[]): Point => {
  const b = bounds(polygon);
  let best: Point = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
  let bestDistance = -1;
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    for (let k = 0; k <= steps; k++) {
      const x = b.minX + ((b.maxX - b.minX) * i) / steps;
      const z = b.minZ + ((b.maxZ - b.minZ) * k) / steps;
      if (!insidePolygon(x, z, polygon)) continue;
      const d = edgeDistance(x, z, polygon);
      if (d > bestDistance) {
        bestDistance = d;
        best = [x, z];
      }
    }
  }
  return best;
};

export const labelPoint = (polygon: readonly Point[]): Point => {
  const b = bounds(polygon);
  const [cx, cz] = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
  return insidePolygon(cx, cz, polygon) ? [cx, cz] : poleOfInaccessibility(polygon);
};

export function planSvg(doc: SceneDocument, options: PlanOptions = {}): string {
  const scale = options.scale ?? 100;
  const cut = options.cut ?? CUT_HEIGHT;
  const margin = options.margin ?? 28;
  const level =
    (options.levelId === undefined
      ? doc.subject.levels[0]
      : doc.subject.levels.find((l) => l.id === options.levelId)) ?? doc.subject.levels[0];
  if (level === undefined) throw new Error("planSvg: the document has no levels");

  const walls = subjectWalls(level);
  if (walls.length === 0) throw new Error("planSvg: the level has no walls");

  const ends = new Map<Wall, WallEnds>(walls.map((w) => [w, wallEnds(w, level.walls)]));
  const outlines = walls.flatMap((w) => wallCorners(w, ends.get(w)));
  const posts = cutPosts(doc.subject.runs, level.elevation + cut, bounds(outlines));
  const extent = bounds([...outlines, ...posts.flat()]);
  const mmPerM = 1000 / scale;
  const width = (extent.maxX - extent.minX) * mmPerM + margin * 2;
  const height = (extent.maxZ - extent.minZ) * mmPerM + margin * 2 + 22;
  const sheet: Sheet = {
    mmPerM,
    originX: extent.minX,
    originZ: extent.minZ,
    margin,
    height: height - 22,
  };
  const p = (x: number, z: number) => project(sheet, x, z);

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}mm" height="${n(height)}mm" viewBox="0 0 ${n(width)} ${n(height)}" font-family="Helvetica, Arial, sans-serif">`,
    `<rect width="${n(width)}" height="${n(height)}" fill="#ffffff"/>`,
  );

  for (const room of level.rooms) {
    const d = room.polygon.map(([x, z], i) => `${i === 0 ? "M" : "L"}${pts(p(x, z))}`).join(" ");
    out.push(`<path d="${d} Z" fill="#f4f2ee" stroke="none"/>`);
  }

  const below = (wall: Wall): boolean => (wall.height ?? level.height) < cut;
  const outline = (piece: readonly (readonly [number, number])[]): string =>
    `${piece.map((c, i) => `${i === 0 ? "M" : "L"}${pts(p(c[0], c[1]))}`).join(" ")} Z`;

  for (const wall of walls) {
    if (below(wall)) {
      for (const piece of wallSolids(wall, (wall.height ?? level.height) / 2, ends.get(wall))) {
        out.push(
          `<path d="${outline(piece)}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.seen}" stroke-linejoin="miter" stroke-miterlimit="${MITER_LIMIT}"/>`,
        );
      }
      continue;
    }
    const drawn = wall.thickness * mmPerM;
    const stroke = Math.min(WEIGHT.cut, drawn / 3);
    for (const piece of wallSolids(wall, cut, ends.get(wall))) {
      out.push(
        `<path d="${outline(piece)}" fill="${INK.poche}" stroke="${INK.line}" stroke-width="${n(stroke)}" stroke-linejoin="miter" stroke-miterlimit="${MITER_LIMIT}"/>`,
      );
    }
  }

  for (const post of posts) {
    out.push(`<path d="${outline(post)}" fill="${INK.poche}" stroke="${INK.line}" stroke-width="${WEIGHT.seen}"/>`);
  }

  for (const wall of walls) {
    if (below(wall)) continue;
    for (const opening of wall.openings) {
      out.push(...openingSymbol(wall, opening, cut, p));
    }
  }

  for (const room of level.rooms) {
    const [cx, cz] = labelPoint(room.polygon);
    const [sx, sy] = p(cx, cz);
    out.push(
      `<text x="${n(sx)}" y="${n(sy - 1)}" text-anchor="middle" font-size="3.2" fill="${INK.label}">${esc(room.name.toUpperCase())}</text>`,
      `<text x="${n(sx)}" y="${n(sy + 3.6)}" text-anchor="middle" font-size="2.6" fill="${INK.faint}">${area(room.polygon).toFixed(1)} m²</text>`,
    );
  }

  out.push(...dimensionStrings(extent, p, sheet));
  out.push(...northPoint(doc, width, margin));
  out.push(...scaleBar(sheet, margin, height));
  out.push(
    `<text x="${n(margin)}" y="${n(height - 4)}" font-size="3" fill="${INK.label}">${esc(doc.title)} — ${esc(level.name)} · 1:${scale}</text>`,
    "</svg>",
  );
  return out.join("\n");
}

const pts = ([x, y]: readonly [number, number]): string => `${n(x)},${n(y)}`;

function subjectWalls(level: Level): Wall[] {
  const same = (a: readonly [number, number], b: readonly [number, number]): boolean =>
    Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  const groups: Wall[][] = [];
  for (const wall of level.walls) {
    const touching = groups.filter((g) =>
      g.some(
        (w) => same(w.start, wall.start) || same(w.start, wall.end) || same(w.end, wall.start) || same(w.end, wall.end),
      ),
    );
    if (touching.length === 0) {
      groups.push([wall]);
      continue;
    }
    const merged = touching.flat().concat(wall);
    for (const g of touching) groups.splice(groups.indexOf(g), 1);
    groups.push(merged);
  }

  const enclosed = (walls: Wall[]): number => {
    const b = bounds(walls.flatMap((w) => [w.start, w.end]));
    return Math.max(0, b.maxX - b.minX) * Math.max(0, b.maxZ - b.minZ);
  };

  let envelope: Wall[] = [];
  for (const group of groups) {
    if (group.length < 3) continue;
    if (enclosed(group) > enclosed(envelope)) envelope = group;
  }
  if (envelope.length === 0) return level.walls;

  const box = bounds(envelope.flatMap((w) => [w.start, w.end]));
  const within =
    (reach: number) =>
    (pt: readonly [number, number]): boolean =>
      pt[0] >= box.minX - reach - 1e-6 &&
      pt[0] <= box.maxX + reach + 1e-6 &&
      pt[1] >= box.minZ - reach - 1e-6 &&
      pt[1] <= box.maxZ + reach + 1e-6;
  const inside = within(0);
  const touches = within(Math.max(...envelope.map((w) => w.thickness)) / 2);
  const attached = groups.filter((g) => g !== envelope && g.some((w) => touches(w.start) || touches(w.end))).flat();

  return level.walls.filter((w) => envelope.includes(w) || (inside(w.start) && inside(w.end)) || attached.includes(w));
}

function cutPosts(runs: readonly Run[], cutAt: number, near: ReturnType<typeof bounds>): [number, number][][] {
  const square = (post: RunPost, width: number): [number, number][] => {
    const [cx, cz] = post.centre;
    const [dx, dz] = post.direction;
    const h = width / 2;
    return [
      [cx - dx * h + dz * h, cz - dz * h - dx * h],
      [cx + dx * h + dz * h, cz + dz * h - dx * h],
      [cx + dx * h - dz * h, cz + dz * h + dx * h],
      [cx - dx * h - dz * h, cz - dz * h + dx * h],
    ];
  };
  return runs
    .filter((run) => run.kind === "veranda" && cutAt > 0 && cutAt < run.height)
    .filter((run) =>
      run.path.every(
        ([x, z]) =>
          x >= near.minX - run.width &&
          x <= near.maxX + run.width &&
          z >= near.minZ - run.width &&
          z <= near.maxZ + run.width,
      ),
    )
    .flatMap((run) => verandaPosts(run).map((post) => square(post, run.width)));
}

type Project = (x: number, z: number) => readonly [number, number];

function openingSymbol(wall: Wall, opening: Opening, cut: number, p: Project): string[] {
  const mark = openingMark(wall, opening, cut);
  const seg = ([a, b]: readonly [readonly [number, number], readonly [number, number]]): string =>
    `M${pts(p(a[0], a[1]))} L${pts(p(b[0], b[1]))}`;

  if (mark.kind === "hidden") {
    return [
      `<path d="${seg([mark.from, mark.to])}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.seen}" stroke-dasharray="1.4 1"/>`,
    ];
  }

  if (mark.kind === "window") {
    return [
      `<path d="${seg(mark.reveals[0])} ${seg(mark.reveals[1])}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.seen}"/>`,
      `<path d="${seg(mark.glazing)}" fill="none" stroke="${INK.glass}" stroke-width="${WEIGHT.symbol}"/>`,
    ];
  }

  const out: string[] = [
    `<path d="${seg(mark.jambs[0])} ${seg(mark.jambs[1])}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.seen}"/>`,
  ];

  const hinge = p(mark.hinge[0], mark.hinge[1]);
  const leaf = p(mark.leaf[0], mark.leaf[1]);
  const shut = p(mark.shut[0], mark.shut[1]);
  const r = Math.hypot(leaf[0] - hinge[0], leaf[1] - hinge[1]);

  out.push(
    `<path d="M${pts(hinge)} L${pts(leaf)}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.symbol}"/>`,
    `<path d="M${pts(leaf)} A${n(r)} ${n(r)} 0 0 ${sweepFlag(hinge, leaf, shut)} ${pts(shut)}" fill="none" stroke="${INK.line}" stroke-width="${WEIGHT.fine}" stroke-dasharray="none"/>`,
  );
  return out;
}

function dimensionStrings(extent: ReturnType<typeof bounds>, p: Project, sheet: Sheet): string[] {
  const out: string[] = [];
  const off = 9;
  const tick = 1.6;

  const run = (
    a: readonly [number, number],
    b: readonly [number, number],
    label: string,
    dx: number,
    dy: number,
  ): void => {
    const [ax, ay] = [a[0] + dx, a[1] + dy];
    const [bx, by] = [b[0] + dx, b[1] + dy];
    out.push(
      `<path d="M${n(ax)},${n(ay)} L${n(bx)},${n(by)}" stroke="${INK.line}" stroke-width="${WEIGHT.fine}"/>`,
      `<path d="M${n(a[0])},${n(a[1])} L${n(ax)},${n(ay)} M${n(b[0])},${n(b[1])} L${n(bx)},${n(by)}" stroke="${INK.faint}" stroke-width="${WEIGHT.fine}"/>`,
      `<path d="M${n(ax - tick)},${n(ay - tick)} L${n(ax + tick)},${n(ay + tick)} M${n(bx - tick)},${n(by - tick)} L${n(bx + tick)},${n(by + tick)}" stroke="${INK.line}" stroke-width="${WEIGHT.fine}"/>`,
      `<text x="${n((ax + bx) / 2)}" y="${n((ay + by) / 2 - 1.4)}" text-anchor="middle" font-size="2.6" fill="${INK.label}">${label}</text>`,
    );
  };

  const mm = (m: number): string => `${Math.round(m * 1000)}`;
  const sw = p(extent.minX, extent.maxZ);
  const se = p(extent.maxX, extent.maxZ);
  const nw = p(extent.minX, extent.minZ);

  run(nw, sw, mm(extent.maxZ - extent.minZ), -off, 0);
  run(sw, se, mm(extent.maxX - extent.minX), 0, off);
  void sheet;
  return out;
}

function northPoint(doc: SceneDocument, width: number, margin: number): string[] {
  const angle = -doc.site.northOffset;
  const cx = width - margin - 6;
  const cy = margin - 4;
  return [
    `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${n(angle)})">`,
    `<path d="M0,6 L0,-2" stroke="${INK.line}" stroke-width="${WEIGHT.symbol}" fill="none"/>`,
    `<path d="M0,-7 L2,-1.5 L-2,-1.5 Z" fill="${INK.line}"/>`,
    `<text x="0" y="-8.4" text-anchor="middle" font-size="2.8" fill="${INK.label}">N</text>`,
    "</g>",
  ];
}

function scaleBar(sheet: Sheet, margin: number, height: number): string[] {
  const metres = 5;
  const len = metres * sheet.mmPerM;
  const y = height - 12;
  const out: string[] = [
    `<path d="M${n(margin)},${n(y)} L${n(margin + len)},${n(y)}" stroke="${INK.line}" stroke-width="${WEIGHT.seen}"/>`,
  ];
  for (let i = 0; i <= metres; i++) {
    const x = margin + i * sheet.mmPerM;
    out.push(
      `<path d="M${n(x)},${n(y - 1.4)} L${n(x)},${n(y + 1.4)}" stroke="${INK.line}" stroke-width="${WEIGHT.fine}"/>`,
    );
  }
  out.push(`<text x="${n(margin + len + 2)}" y="${n(y + 1)}" font-size="2.6" fill="${INK.label}">${metres} m</text>`);
  return out;
}
