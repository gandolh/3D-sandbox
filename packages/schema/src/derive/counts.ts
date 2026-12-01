import type { Room, SceneDocument } from "./../document.js";
import { area } from "../geometry.js";

export interface SceneCounts {
  walls: number;
  openings: number;
  shots: number;
}

export function sceneCounts(doc: SceneDocument): SceneCounts {
  let walls = 0;
  let openings = 0;
  for (const level of doc.subject.levels) {
    walls += level.walls.length;
    for (const wall of level.walls) openings += wall.openings.length;
  }
  return { walls, openings, shots: doc.shots.length };
}

export interface RoomArea {
  room: Room;
  area: number;
}

export function scheduleOfAreas(doc: SceneDocument): RoomArea[] {
  return doc.subject.levels.flatMap((level) => level.rooms.map((room) => ({ room, area: area(room.polygon) })));
}
