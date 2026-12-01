import RAPIER from "@dimforge/rapier3d-compat";
import type { SceneDocument } from "@solstice/schema";
import { type CuboidCollider, deriveColliders, type PlacementSizes } from "./colliders.js";

export interface DropOptions {
  halfExtents?: [number, number, number];
  rotationY?: number;
  maxSteps?: number;
  restSpeed?: number;
  ignoreEntity?: string;
}

export interface DropResult {
  position: [number, number, number];
  settled: boolean;
  steps: number;
  restingOn: string | null;
}

let initialised: Promise<void> | null = null;

export const initPhysics = async (): Promise<void> => {
  initialised ??= RAPIER.init();
  return initialised;
};

function shapeOf(collider: CuboidCollider): RAPIER.ColliderDesc {
  if (collider.outline !== undefined) {
    const hy = collider.halfExtents[1];
    const points = new Float32Array(collider.outline.flatMap(([x, z]) => [x, -hy, z, x, hy, z]));
    const hull = RAPIER.ColliderDesc.convexHull(points);
    if (hull !== null) return hull;
  }
  return RAPIER.ColliderDesc.cuboid(...collider.halfExtents);
}

export class PhysicsWorld {
  private readonly world: RAPIER.World;
  private readonly byHandle = new Map<number, CuboidCollider>();

  readonly colliders: readonly CuboidCollider[];

  private constructor(colliders: readonly CuboidCollider[]) {
    this.colliders = colliders;
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    for (const collider of colliders) {
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(...collider.position)
          .setRotation(quaternionFromY(collider.rotationY)),
      );
      const created = this.world.createCollider(shapeOf(collider), body);
      this.byHandle.set(created.handle, collider);
    }
    this.world.step();
  }

  static async create(doc: SceneDocument, sizes?: PlacementSizes): Promise<PhysicsWorld> {
    await initPhysics();
    return new PhysicsWorld(deriveColliders(doc, sizes));
  }

  static async fromColliders(colliders: readonly CuboidCollider[]): Promise<PhysicsWorld> {
    await initPhysics();
    return new PhysicsWorld(colliders);
  }

  get colliderCount(): number {
    return this.colliders.length;
  }

  private collidersOf(entity: string | undefined): number[] {
    if (entity === undefined) return [];
    return [...this.byHandle].filter(([, c]) => c.entity === entity).map(([handle]) => handle);
  }

  dropToRest(from: [number, number, number], options: DropOptions = {}): DropResult {
    const halfExtents = options.halfExtents ?? [0.3, 0.4, 0.3];
    const maxSteps = options.maxSteps ?? 600;
    const restSpeed = options.restSpeed ?? 0.01;

    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(...from)
        .setRotation(quaternionFromY(options.rotationY ?? 0))
        .lockRotations(),
    );
    const collider = this.world.createCollider(RAPIER.ColliderDesc.cuboid(...halfExtents), body);

    const muted = this.collidersOf(options.ignoreEntity);
    for (const handle of muted) this.world.getCollider(handle)?.setEnabled(false);

    let steps = 0;
    let settled = false;
    let restingBelow = 0;

    for (; steps < maxSteps; steps++) {
      this.world.step();
      const v = body.linvel();
      restingBelow = Math.hypot(v.x, v.y, v.z) < restSpeed ? restingBelow + 1 : 0;
      if (restingBelow >= 5) {
        settled = true;
        break;
      }
    }

    const t = body.translation();
    const position: [number, number, number] = [t.x, t.y, t.z];
    const q = body.rotation();
    const yaw = 2 * Math.atan2(q.y, q.w);

    this.world.removeCollider(collider, false);
    this.world.removeRigidBody(body);

    const surface = this.surfaceBelow(position, halfExtents, yaw);
    if (surface !== null) position[1] = surface.y + halfExtents[1];

    for (const handle of muted) this.world.getCollider(handle)?.setEnabled(true);

    return { position, settled, steps, restingOn: surface?.entity ?? null };
  }

  overlaps(at: [number, number, number], halfExtents: [number, number, number]): boolean {
    const shape = new RAPIER.Cuboid(...halfExtents);
    const hit = this.world.intersectionWithShape({ x: at[0], y: at[1], z: at[2] }, { x: 0, y: 0, z: 0, w: 1 }, shape);
    return hit !== null;
  }

  private surfaceBelow(
    position: [number, number, number],
    halfExtents: [number, number, number],
    rotationY: number,
  ): { entity: string; y: number } | null {
    const originY = position[1] - halfExtents[1] + 0.25;
    const inset = 0.02;
    const dx = Math.max(0, halfExtents[0] - inset);
    const dz = Math.max(0, halfExtents[2] - inset);
    const cos = Math.cos(rotationY);
    const sin = Math.sin(rotationY);
    const nx = Math.ceil((2 * dx) / SPACING);
    const nz = Math.ceil((2 * dz) / SPACING);
    const origins: [number, number][] = [];
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= nz; j++) {
        const lx = nx === 0 ? 0 : -dx + (2 * dx * i) / nx;
        const lz = nz === 0 ? 0 : -dz + (2 * dz * j) / nz;
        origins.push([position[0] + lx * cos + lz * sin, position[2] - lx * sin + lz * cos]);
      }
    }

    let best: { entity: string; toi: number; specific: boolean } | null = null;
    for (const [ox, oz] of origins) {
      const ray = new RAPIER.Ray({ x: ox, y: originY, z: oz }, { x: 0, y: -1, z: 0 });
      this.world.intersectionsWithRay(ray, 0.6, true, (hit) => {
        const collider = this.byHandle.get(hit.collider.handle);
        if (collider === undefined) return true;
        const candidate = {
          entity: collider.entity,
          toi: hit.timeOfImpact,
          specific: collider.source !== "terrain",
        };
        if (
          best === null ||
          (candidate.specific && !best.specific) ||
          (candidate.specific === best.specific && candidate.toi < best.toi)
        ) {
          best = candidate;
        }
        return true;
      });
    }

    if (best === null) return null;
    const found = best as { entity: string; toi: number };
    return { entity: found.entity, y: originY - found.toi };
  }

  dispose(): void {
    this.world.free();
    this.byHandle.clear();
  }
}

const SPACING = 0.25;

function quaternionFromY(angle: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) };
}
