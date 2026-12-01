import {
  degToRad,
  type Level,
  type Opening,
  squareEnds,
  type Wall,
  type WallEnds,
  wallAngle,
  wallBearing,
  wallLength,
  wallMidpoint,
  wallOutline,
  wallPoint,
} from "@solstice/schema";
import * as THREE from "three";
import { Brush, type Evaluator, SUBTRACTION } from "three-bvh-csg";
import { ensureStandardAttributes } from "../attributes.js";
import { extrudePolygon } from "../polygon.js";

export function wallSolid(wall: Wall, level: Level, ends: WallEnds = squareEnds(wall)): THREE.BufferGeometry {
  const height = wall.height ?? level.height;
  const outline = wallOutline(wall, ends).map(([along, across]) => wallPoint(wall, along, across));
  return extrudePolygon(outline, level.elevation, height);
}

export function openingVoid(opening: Opening, wall: Wall, level: Level): THREE.BufferGeometry {
  const length = wallLength(wall);
  const [midX, midZ] = wallMidpoint(wall);
  const angle = wallAngle(wall);

  const depth = wall.thickness * 3;
  const geometry = new THREE.BoxGeometry(opening.width, opening.height, depth);

  const alongCentre = opening.offset + opening.width / 2 - length / 2;
  geometry.translate(alongCentre, opening.sill + opening.height / 2, 0);
  geometry.rotateY(angle);
  geometry.translate(midX, level.elevation, midZ);
  return geometry;
}

export function buildWall(
  wall: Wall,
  level: Level,
  evaluator: Evaluator,
  ends: WallEnds = squareEnds(wall),
): THREE.BufferGeometry {
  const solid = wallSolid(wall, level, ends);
  if (wall.openings.length === 0) return ensureStandardAttributes(solid);

  let current = new Brush(solid);
  current.updateMatrixWorld();

  for (const opening of wall.openings) {
    const cutter = new Brush(openingVoid(opening, wall, level));
    cutter.updateMatrixWorld();
    const result = evaluator.evaluate(current, cutter, SUBTRACTION);
    result.updateMatrixWorld();
    current = result;
  }

  return ensureStandardAttributes(current.geometry);
}

export { degToRad, wallAngle, wallBearing, wallLength, wallMidpoint };
