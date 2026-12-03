import { fixtureFootprint, fixtureLevel } from "../../derive/fixtures.js";
import { wallEnds, wallOutline, wallPoint } from "../../derive/walls.js";
import { FIXTURE_FINISH } from "../../document.js";
import { area, intervalsOverlap, polygonNetArea } from "../../geometry.js";
import type { RawFinding, Rule } from "../types.js";

const SLACK_AREA = 1e-3;

export const fixtureInARoom: Rule = {
  name: "fixture-in-a-room",
  run(doc) {
    const out: RawFinding[] = [];
    (doc.subject.fixtures ?? []).forEach((fixture, i) => {
      const path = `subject.fixtures[${i}]`;
      const named = `${fixture.kind} "${fixture.id}"`;
      const level = fixtureLevel(doc.subject.levels, fixture);
      if (level === undefined) {
        out.push({
          rule: "fixture-in-a-room",
          severity: "warning",
          path,
          message: `${named} stands at y = ${fixture.position[1].toFixed(2)} m, on no level — a fixture is fitted to a room on the level it stands on`,
        });
        return;
      }
      const footprint = fixtureFootprint(fixture);
      if (level.rooms.some((room) => polygonNetArea(footprint, [room.polygon]) <= SLACK_AREA)) return;
      out.push({
        rule: "fixture-in-a-room",
        severity: "warning",
        path,
        message:
          level.rooms.length === 0
            ? `${named} stands on level "${level.id}", which has no rooms — a fixture is fitted to a room`
            : `${named} is not inside any room on level "${level.id}" — a fixture is fitted to a room, so its footprint stays within one`,
      });
    });
    return out;
  },
};

export const fixtureClearOfWalls: Rule = {
  name: "fixture-clear-of-walls",
  run(doc) {
    const out: RawFinding[] = [];
    (doc.subject.fixtures ?? []).forEach((fixture, i) => {
      const footprint = fixtureFootprint(fixture);
      const whole = area(footprint);
      const bottom = fixture.position[1];
      for (const level of doc.subject.levels) {
        for (const wall of level.walls) {
          const top = level.elevation + (wall.height ?? level.height);
          if (!intervalsOverlap(bottom, bottom + fixture.height, level.elevation, top)) continue;
          const outline = wallOutline(wall, wallEnds(wall, level.walls)).map(([along, across]) =>
            wallPoint(wall, along, across),
          );
          const overlap = whole - polygonNetArea(footprint, [outline]);
          if (overlap <= SLACK_AREA) continue;
          out.push({
            rule: "fixture-clear-of-walls",
            severity: "warning",
            path: `subject.fixtures[${i}]`,
            message: `${fixture.kind} "${fixture.id}" overlaps wall "${wall.id}" by ${overlap.toFixed(2)} m² in plan — a fitted fixture stands against a wall, not in it`,
          });
        }
      }
    });
    return out;
  },
};

export const fixtureFinishIsDrawn: Rule = {
  name: "fixture-finish-is-drawn",
  run(doc) {
    const out: RawFinding[] = [];
    (doc.subject.fixtures ?? []).forEach((fixture, i) => {
      if (fixture.finish === undefined || FIXTURE_FINISH[fixture.kind] !== undefined) return;
      out.push({
        rule: "fixture-finish-is-drawn",
        severity: "warning",
        path: `subject.fixtures[${i}].finish`,
        message: `${fixture.kind} "${fixture.id}" has a finish, but a ${fixture.kind} is drawn in one material — it will not be used`,
      });
    });
    return out;
  },
};
