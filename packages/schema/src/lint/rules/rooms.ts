import { itemAt } from "../../item-at.js";
import { wallAngle, wallLength } from "../../derive/walls.js";
import type { Level, Room, Wall } from "../../document.js";
import { area, bounds, boundsContain, pointInPolygon, polygonNetArea } from "../../geometry.js";
import type { RawFinding, Rule } from "../types.js";

const MIN_AREA: Record<Room["use"], number> = {
  living: 12,
  bed: 6.5,
  kitchen: 5,
  bath: 2.5,
  hall: 1.5,
  store: 0.5,
  utility: 1,
};

const NEEDS_DAYLIGHT: readonly Room["use"][] = ["living", "bed", "kitchen"];

export const roomsAreHabitable: Rule = {
  name: "rooms-are-habitable",
  run(doc) {
    const out: RawFinding[] = [];

    doc.subject.levels.forEach((level, li) => {
      if (level.rooms.length === 0) return;
      const envelope = bounds(level.walls.flatMap((w) => [w.start, w.end]));

      level.rooms.forEach((room, ri) => {
        const path = `subject.levels[${li}].rooms[${ri}]`;
        const floor = area(room.polygon);

        if (floor < 1e-3) {
          out.push({
            rule: "rooms-are-habitable",
            severity: "error",
            path,
            message: `room "${room.name}" has no area`,
          });
          return;
        }

        if (level.walls.length > 0 && !boundsContain(envelope, bounds(room.polygon), 1e-6)) {
          out.push({
            rule: "rooms-are-habitable",
            severity: "error",
            path,
            message: `room "${room.name}" extends outside the walls of level "${level.id}" — a room is a claim about space the walls enclose`,
          });
        }

        const floor2dp = floor.toFixed(1);
        if (floor < MIN_AREA[room.use]) {
          out.push({
            rule: "rooms-are-habitable",
            severity: "warning",
            path,
            message: `${room.use} "${room.name}" is ${floor2dp} m², below the ${MIN_AREA[room.use]} m² a ${room.use} needs to be one`,
          });
        }

        if (NEEDS_DAYLIGHT.includes(room.use) && !hasWindow(room, level)) {
          out.push({
            rule: "rooms-are-habitable",
            severity: "warning",
            path,
            message: `${room.use} "${room.name}" has no window — every habitable room needs daylight, and nothing else in the document notices a room that is sealed`,
          });
        }
      });

      for (let a = 0; a < level.rooms.length; a++) {
        for (let b = a + 1; b < level.rooms.length; b++) {
          const first = itemAt(level.rooms, a);
          const second = itemAt(level.rooms, b);
          const shared = area(first.polygon) - polygonNetArea(first.polygon, [second.polygon]);
          if (shared <= 1e-3) continue;
          out.push({
            rule: "rooms-are-habitable",
            severity: "error",
            path: `subject.levels[${li}].rooms[${b}]`,
            message: `rooms "${first.name}" and "${second.name}" overlap by ${shared.toFixed(1)} m² — one floor cannot be in two rooms`,
          });
        }
      }
    });

    return out;
  },
};

function hasWindow(room: Room, level: Level): boolean {
  return level.walls.some((wall) =>
    wall.openings.some((opening) => {
      if (opening.kind !== "window") return false;
      return sidesOf(wall, opening.offset + opening.width / 2).some((p) => pointInPolygon(p, room.polygon));
    }),
  );
}

const REACH = 0.3;

function sidesOf(wall: Wall, along: number): [number, number][] {
  const length = wallLength(wall);
  const angle = wallAngle(wall);
  const [x1, z1] = wall.start;
  const [x2, z2] = wall.end;
  const t = length === 0 ? 0 : along / length;
  const x = x1 + (x2 - x1) * t;
  const z = z1 + (z2 - z1) * t;
  const step = wall.thickness / 2 + REACH;
  const nx = Math.sin(angle) * step;
  const nz = Math.cos(angle) * step;
  return [
    [x + nx, z + nz],
    [x - nx, z - nz],
  ];
}
