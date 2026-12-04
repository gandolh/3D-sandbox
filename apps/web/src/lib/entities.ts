import {
  type Fixture,
  type Level,
  type Opening,
  type Placement,
  type Room,
  type SceneDocument,
  type Wall,
  wallBearing,
  wallLength,
} from "@solstice/schema";

export interface WallRef {
  kind: "wall";
  wall: Wall;
  level: Level;
  levelIndex: number;
  wallIndex: number;
}

export interface PlacementRef {
  kind: "placement";
  placement: Placement;
  index: number;
}

export interface FixtureRef {
  kind: "fixture";
  fixture: Fixture;
  index: number;
}

export interface OpeningRef {
  kind: "opening";
  opening: Opening;
  wall: Wall;
  levelIndex: number;
  wallIndex: number;
  openingIndex: number;
}

export interface RoomRef {
  kind: "room";
  room: Room;
  levelIndex: number;
  roomIndex: number;
}

export type EntityRef =
  | WallRef
  | OpeningRef
  | RoomRef
  | PlacementRef
  | FixtureRef
  | { kind: "roof"; id: string; index: number }
  | { kind: "slab"; id: string }
  | { kind: "other"; id: string };

export function findEntity(doc: SceneDocument, id: string): EntityRef | null {
  for (const [levelIndex, level] of doc.subject.levels.entries()) {
    for (const [wallIndex, wall] of level.walls.entries()) {
      if (wall.id === id) return { kind: "wall", wall, level, levelIndex, wallIndex };
      for (const [openingIndex, opening] of wall.openings.entries()) {
        if (opening.id === id) return { kind: "opening", opening, wall, levelIndex, wallIndex, openingIndex };
      }
    }
    for (const [roomIndex, room] of level.rooms.entries()) {
      if (room.id === id) return { kind: "room", room, levelIndex, roomIndex };
    }
    for (const slab of level.slabs) {
      if (slab.id === id) return { kind: "slab", id };
    }
  }
  for (const [index, roof] of doc.subject.roofs.entries()) {
    if (roof.id === id) return { kind: "roof", id, index };
  }
  for (const [index, placement] of doc.subject.placements.entries()) {
    if (placement.id === id) return { kind: "placement", placement, index };
  }
  for (const [index, fixture] of (doc.subject.fixtures ?? []).entries()) {
    if (fixture.id === id) return { kind: "fixture", fixture, index };
  }
  return null;
}

export { wallBearing, wallLength };

export function setWallLength(wall: Wall, length: number): void {
  const current = wallLength(wall);
  if (current < 1e-6) return;
  const ux = (wall.end[0] - wall.start[0]) / current;
  const uz = (wall.end[1] - wall.start[1]) / current;
  wall.end = [wall.start[0] + ux * length, wall.start[1] + uz * length];
}

export function setWallBearing(wall: Wall, bearing: number): void {
  const length = wallLength(wall);
  const rad = (bearing * Math.PI) / 180;
  wall.end = [wall.start[0] + Math.sin(rad) * length, wall.start[1] - Math.cos(rad) * length];
}

export function translateWall(wall: Wall, dx: number, dz: number): void {
  wall.start = [wall.start[0] + dx, wall.start[1] + dz];
  wall.end = [wall.end[0] + dx, wall.end[1] + dz];
}

export function translatePlacement(placement: Placement, dx: number, dz: number): void {
  placement.position = [placement.position[0] + dx, placement.position[1], placement.position[2] + dz];
}

export function translateFixture(fixture: Fixture, dx: number, dz: number): void {
  fixture.position = [fixture.position[0] + dx, fixture.position[1], fixture.position[2] + dz];
}

export function translateEntity(doc: SceneDocument, id: string, dx: number, dz: number): boolean {
  const entity = findEntity(doc, id);
  if (entity === null) return false;
  switch (entity.kind) {
    case "wall":
      translateWall(entity.wall, dx, dz);
      return true;
    case "placement":
      translatePlacement(entity.placement, dx, dz);
      return true;
    case "fixture":
      translateFixture(entity.fixture, dx, dz);
      return true;
    default:
      return false;
  }
}
