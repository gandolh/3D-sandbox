import type { PhysicsWorld, StandingSpot, Walker } from "@solstice/physics";
import { MAX_DELTA_SECONDS, type Vec3, walkDelta, walkIntent } from "./cameraKeys.js";

export type CameraMode = "fly" | "walk";

export type WalkRefusal = Extract<StandingSpot, { found: false }>["reason"];

export class Walking {
  private walker: Walker | null = null;
  private world: PhysicsWorld | null = null;
  private nudged = { x: 0, z: 0 };

  get on(): boolean {
    return this.walker !== null;
  }

  start(world: PhysicsWorld, eye: Vec3): WalkRefusal | null {
    const spot = world.standingSpotBelow([eye.x, eye.y, eye.z]);
    if (!spot.found) return spot.reason;
    this.stop();
    this.walker = world.createWalker(spot.feet);
    this.world = world;
    return null;
  }

  stop(): void {
    this.walker?.dispose();
    this.walker = null;
    this.world = null;
    this.nudged = { x: 0, z: 0 };
  }

  rebuild(world: PhysicsWorld): void {
    const walker = this.walker;
    if (walker === null || world === this.world) return;
    walker.dispose();
    this.walker = world.createWalker(walker.feet, { crouched: walker.crouched });
    this.world = world;
  }

  nudge(delta: Vec3): void {
    this.nudged = { x: this.nudged.x + delta.x, z: this.nudged.z + delta.z };
  }

  step(keys: ReadonlySet<string>, yaw: number, deltaSeconds: number): Vec3 | null {
    const walker = this.walker;
    if (walker === null || walker.disposed) return null;
    const dt = Math.min(Math.max(deltaSeconds, 0), MAX_DELTA_SECONDS);
    const keyed = walkDelta(keys, yaw, dt);
    const desired = { x: keyed.x + this.nudged.x, z: keyed.z + this.nudged.z };
    this.nudged = { x: 0, z: 0 };
    walker.move(desired, dt, walkIntent(keys));
    const [x, y, z] = walker.eye;
    return { x, y, z };
  }
}
