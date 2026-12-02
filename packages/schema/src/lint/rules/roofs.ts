import type { Level, Roof, Wall } from "../../document.js";
import { area, bounds, boundsContain, intervalsOverlap } from "../../geometry.js";
import { degToRad } from "../../units.js";
import type { RawFinding, Rule } from "../types.js";

export const roofCoversWalls: Rule = {
  name: "roof-covers-walls",
  run(doc) {
    const out: RawFinding[] = [];
    const levels = doc.subject.levels;

    doc.subject.roofs.forEach((roof, ri) => {
      const path = `subject.roofs[${ri}]`;

      if (roof.kind === "shed" && roof.fall === undefined) {
        out.push({
          rule: "roof-covers-walls",
          severity: "error",
          path,
          message: `shed roof "${roof.id}" has no fall — give the bearing it slopes down toward: 0, 90, 180 or 270`,
        });
        return;
      }
      if (roof.kind === "shed" && roof.fall !== undefined && !Number.isInteger(roof.fall / 90)) {
        out.push({
          rule: "roof-covers-walls",
          severity: "error",
          path,
          message: `shed roof "${roof.id}" falls toward ${roof.fall}° — a fall is a multiple of 90°`,
        });
        return;
      }
      if (roof.kind !== "shed" && roof.fall !== undefined) {
        out.push({
          rule: "roof-covers-walls",
          severity: "warning",
          path,
          message: `roof "${roof.id}" is ${roof.kind} but has a fall of ${roof.fall}° — the fall is ignored`,
        });
      }

      if (area(roof.footprint) < 1e-3) {
        out.push({
          rule: "roof-covers-walls",
          severity: "error",
          path,
          message: `roof "${roof.id}" has a zero-area footprint`,
        });
        return;
      }
      if (roof.kind === "flat" && roof.pitch > 1e-6) {
        out.push({
          rule: "roof-covers-walls",
          severity: "warning",
          path,
          message: `roof "${roof.id}" is flat but has a pitch of ${roof.pitch}° — the pitch is ignored`,
        });
      }

      const plate = roof.kind === "shed" ? roof.baseElevation + shedRise(roof) : roof.baseElevation;
      let host: (typeof levels)[number] | undefined;
      let best = Infinity;
      for (const level of levels) {
        const delta = Math.abs(level.elevation + level.height - plate);
        if (delta < best) {
          best = delta;
          host = level;
        }
      }
      if (host === undefined || best > 0.5) {
        out.push({
          rule: "roof-covers-walls",
          severity: "warning",
          path,
          message:
            roof.kind === "shed"
              ? `shed roof "${roof.id}" meets the wall at ${plate.toFixed(2)} m under its high edge, which matches no level's top — cannot verify it covers anything`
              : `roof "${roof.id}" sits at ${roof.baseElevation.toFixed(2)} m, which matches no level's top — cannot verify it covers anything`,
        });
        return;
      }
      if (host.walls.length === 0) return;

      const roofBox = bounds(roof.footprint);
      const covered = structureUnder(host, roofBox);

      if (covered.length === 0) {
        const overSlab = host.slabs.some((slab) => {
          const box = bounds(slab.polygon);
          return (
            intervalsOverlap(roofBox.minX, roofBox.maxX, box.minX, box.maxX, -roof.overhang) &&
            intervalsOverlap(roofBox.minZ, roofBox.maxZ, box.minZ, box.maxZ, -roof.overhang)
          );
        });
        if (overSlab) return;

        out.push({
          rule: "roof-covers-walls",
          severity: "warning",
          path,
          message: `roof "${roof.id}" sits over neither walls nor a slab of level "${host.id}" — it shelters nothing`,
        });
        return;
      }

      const wallBounds = bounds(covered.flatMap((w) => [w.start, w.end]));
      const roofBounds = roofBox;

      if (!boundsContain(roofBounds, wallBounds, EAVE_EPSILON - roof.overhang)) {
        out.push({
          rule: "roof-covers-walls",
          severity: "error",
          path,
          message: `roof "${roof.id}" does not cover the walls of level "${host.id}" by its declared ${roof.overhang} m overhang — ${covered.length} wall(s) beneath it — footprint spans x ${roofBounds.minX.toFixed(2)}…${roofBounds.maxX.toFixed(2)}, z ${roofBounds.minZ.toFixed(2)}…${roofBounds.maxZ.toFixed(2)} but those walls span x ${wallBounds.minX.toFixed(2)}…${wallBounds.maxX.toFixed(2)}, z ${wallBounds.minZ.toFixed(2)}…${wallBounds.maxZ.toFixed(2)}`,
        });
      }
    });

    return out;
  },
};

const EAVE_EPSILON = 1e-3;

function shedRise(roof: Roof): number {
  const box = bounds(roof.footprint);
  const quarter = Math.round((roof.fall ?? 0) / 90);
  const span = quarter % 2 === 0 ? box.maxZ - box.minZ : box.maxX - box.minX;
  return span * Math.tan(degToRad(roof.pitch));
}

const MAJORITY = 0.5;

function structureUnder(level: Level, roofBox: ReturnType<typeof bounds>): Wall[] {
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

  const roofArea = Math.max(0, roofBox.maxX - roofBox.minX) * Math.max(0, roofBox.maxZ - roofBox.minZ);

  let best: Wall[] = [];
  let bestOverlap = 0;
  for (const group of groups) {
    const box = bounds(group.flatMap((w) => [w.start, w.end]));
    const overlap =
      Math.max(0, Math.min(roofBox.maxX, box.maxX) - Math.max(roofBox.minX, box.minX)) *
      Math.max(0, Math.min(roofBox.maxZ, box.maxZ) - Math.max(roofBox.minZ, box.minZ));

    if (overlap < roofArea * MAJORITY) continue;
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = group;
    }
  }
  return best;
}
