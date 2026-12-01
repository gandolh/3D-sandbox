import type { Shot } from "@solstice/schema";
import * as THREE from "three";

export const FILM_WIDTH_MM = 36;

export function shotFov(focalLength: number, aspect: number): number {
  const filmHeight = FILM_WIDTH_MM / aspect;
  return THREE.MathUtils.radToDeg(2 * Math.atan(filmHeight / (2 * focalLength)));
}

export function shotCamera(shot: Shot): THREE.PerspectiveCamera {
  const aspect = shot.render.width / shot.render.height;
  const camera = new THREE.PerspectiveCamera(shotFov(shot.camera.focalLength, aspect), aspect, 0.1, 2000);
  camera.position.set(...shot.camera.position);
  camera.lookAt(new THREE.Vector3(...shot.camera.target));
  camera.updateProjectionMatrix();
  return camera;
}

export function frameShot(camera: THREE.PerspectiveCamera, shot: Shot): THREE.Vector3 {
  camera.position.set(...shot.camera.position);
  camera.fov = shotFov(shot.camera.focalLength, camera.aspect);
  camera.updateProjectionMatrix();
  return new THREE.Vector3(...shot.camera.target);
}
