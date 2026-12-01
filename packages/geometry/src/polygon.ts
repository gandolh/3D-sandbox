import { type Plan, pointInPolygon, itemAt } from "@solstice/schema";
import * as THREE from "three";

import { ensureStandardAttributes } from "./attributes.js";

export { pointInPolygon };

export function shapeFromPolygon(polygon: readonly Plan[]): THREE.Shape {
  const shape = new THREE.Shape();
  const first = polygon[0];
  if (first === undefined) throw new Error("shapeFromPolygon: empty polygon");
  shape.moveTo(first[0], first[1]);
  for (let i = 1; i < polygon.length; i++) {
    const p = itemAt(polygon, i);
    shape.lineTo(p[0], p[1]);
  }
  shape.closePath();
  return shape;
}

export function extrudePolygon(polygon: readonly Plan[], base: number, height: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shapeFromPolygon(polygon), {
    depth: height,
    bevelEnabled: false,
  });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, base + height, 0);
  return ensureStandardAttributes(geometry);
}
