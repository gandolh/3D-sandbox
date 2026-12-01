import type { Level, Wall, WallEnds } from "@solstice/schema";
import type * as THREE from "three";

export class GeometryCache {
  private readonly limit: number;
  private readonly walls = new Map<string, THREE.BufferGeometry>();

  hits = 0;
  misses = 0;

  constructor(limit = 256) {
    this.limit = limit;
  }

  wall(wall: Wall, level: Level, ends: WallEnds, build: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const key = JSON.stringify([wall, level.height, level.elevation, ends]);
    const hit = this.walls.get(key);
    if (hit !== undefined) {
      this.hits++;
      return hit.clone();
    }

    this.misses++;
    const geometry = build();
    this.walls.set(key, geometry);

    while (this.walls.size > this.limit) {
      const oldest = this.walls.keys().next();
      if (oldest.done === true) break;
      this.walls.get(oldest.value)?.dispose();
      this.walls.delete(oldest.value);
    }

    return geometry.clone();
  }

  get size(): number {
    return this.walls.size;
  }

  dispose(): void {
    for (const geometry of this.walls.values()) geometry.dispose();
    this.walls.clear();
  }
}
