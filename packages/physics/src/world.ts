import RAPIER from "@dimforge/rapier3d-compat";
import { type Plan, pointInPolygon, type SceneDocument } from "@solstice/schema";
import {
  type CuboidCollider,
  deriveColliders,
  type FloorCover,
  floorCovers,
  type PlacementSizes,
} from "./colliders.js";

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

export type Point = [number, number, number];

export const WALKER = {
  height: 1.75,
  crouchHeight: 1.15,
  radius: 0.25,
  eye: 1.62,
  crouchEye: 1.0,
  step: 0.3,
  snap: 0.3,
  gap: 0.01,
  gravity: 9.81,
  maxFall: 20,
  jump: 4.5,
} as const;

export interface WalkIntent {
  jump?: boolean;
  crouch?: boolean;
}

export interface WalkStep {
  translation: Point;
  grounded: boolean;
  crouched: boolean;
}

export type StandingSpot =
  { found: true; feet: Point } | { found: false; reason: "inside" | "nothing below" | "no room" };

const WALKER_GROUPS = 0x0002_0000;
const SCENE_QUERY = 0xffff_0001;
const MAX_DROP = 1000;
/** Metres along the ground. Below it a drop keeps the X and the Z it started from, free of the engine's rounding. */
const MIN_SLIDE = 0.001;
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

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
  private readonly walkers = new Set<Walker>();
  private readonly covers: readonly FloorCover[];
  private freed = false;

  readonly colliders: readonly CuboidCollider[];

  private constructor(colliders: readonly CuboidCollider[], covers: readonly FloorCover[]) {
    this.colliders = colliders;
    this.covers = covers;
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
    return new PhysicsWorld(deriveColliders(doc, sizes), floorCovers(doc));
  }

  static async fromColliders(colliders: readonly CuboidCollider[]): Promise<PhysicsWorld> {
    await initPhysics();
    return new PhysicsWorld(colliders, []);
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
    const slid = Math.hypot(t.x - from[0], t.z - from[2]) >= MIN_SLIDE;
    const position: [number, number, number] = slid ? [t.x, t.y, t.z] : [from[0], t.y, from[2]];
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
    const hit = this.world.intersectionWithShape(
      { x: at[0], y: at[1], z: at[2] },
      IDENTITY,
      shape,
      undefined,
      SCENE_QUERY,
    );
    return hit !== null;
  }

  standingSpotBelow(eye: Point): StandingSpot {
    const origin = { x: eye[0], y: eye[1], z: eye[2] };
    if (this.world.projectPoint(origin, true, undefined, SCENE_QUERY)?.isInside === true) {
      return { found: false, reason: "inside" };
    }
    const hit = this.world.castRay(
      new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 }),
      MAX_DROP,
      true,
      undefined,
      SCENE_QUERY,
    );
    if (hit === null) return { found: false, reason: "nothing below" };
    const feet: Point = [eye[0], eye[1] - hit.timeOfImpact, eye[2]];
    if (!roomAt(this.world, feet, false)) return { found: false, reason: "no room" };
    return { found: true, feet };
  }

  createWalker(feet: Point, options: { crouched?: boolean } = {}): Walker {
    const walker = new Walker(this.world, feet, options.crouched === true, (gone) => this.walkers.delete(gone));
    this.walkers.add(walker);
    return walker;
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
    const origins: Plan[] = [];
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= nz; j++) {
        const lx = nx === 0 ? 0 : -dx + (2 * dx * i) / nx;
        const lz = nz === 0 ? 0 : -dz + (2 * dz * j) / nz;
        origins.push([position[0] + lx * cos + lz * sin, position[2] - lx * sin + lz * cos]);
      }
    }

    let best: { entity: string; toi: number; specific: boolean; slab: boolean } | null = null;
    for (const [ox, oz] of origins) {
      const ray = new RAPIER.Ray({ x: ox, y: originY, z: oz }, { x: 0, y: -1, z: 0 });
      this.world.intersectionsWithRay(ray, 0.6, true, (hit) => {
        const collider = this.byHandle.get(hit.collider.handle);
        if (collider === undefined) return true;
        const candidate = {
          entity: collider.entity,
          toi: hit.timeOfImpact,
          specific: collider.source !== "terrain",
          slab: collider.source === "slab",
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
    const found = best as { entity: string; toi: number; slab: boolean };
    const y = originY - found.toi;
    return { entity: found.entity, y: found.slab ? this.coveredHeight(y, origins) : y };
  }

  /** The height of a slab, or of the highest finish or rug that lies on it under one of the points. */
  private coveredHeight(slabY: number, points: readonly Plan[]): number {
    const tops = this.covers
      .filter(({ top }) => top <= slabY + MAX_COVER + EPSILON)
      .filter(({ outline }) => points.some((point) => pointInPolygon(point, outline)))
      .map(({ top }) => top);
    return Math.max(slabY, ...tops);
  }

  dispose(): void {
    if (this.freed) return;
    this.freed = true;
    for (const walker of [...this.walkers]) walker.dispose();
    this.world.free();
    this.byHandle.clear();
  }
}

export class Walker {
  private readonly world: RAPIER.World;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly collider: RAPIER.Collider;
  private readonly onDispose: (walker: Walker) => void;
  private at: Point;
  private rising = 0;
  private onGround = false;
  private low: boolean;
  private gone = false;

  constructor(world: RAPIER.World, feet: Point, crouched: boolean, onDispose: (walker: Walker) => void) {
    this.world = world;
    this.at = [...feet];
    this.low = crouched;
    this.onDispose = onDispose;
    const centre = centreOf(feet, crouched);
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(halfHeightOf(crouched), WALKER.radius)
        .setTranslation(centre.x, centre.y, centre.z)
        .setCollisionGroups(WALKER_GROUPS),
    );
    this.controller = world.createCharacterController(WALKER.gap);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setSlideEnabled(true);
    this.controller.disableAutostep();
    this.controller.disableSnapToGround();
    this.controller.setApplyImpulsesToDynamicBodies(false);
  }

  get feet(): Point {
    return [...this.at];
  }

  get eye(): Point {
    return [this.at[0], this.at[1] + (this.low ? WALKER.crouchEye : WALKER.eye), this.at[2]];
  }

  get grounded(): boolean {
    return this.onGround;
  }

  get crouched(): boolean {
    return this.low;
  }

  get disposed(): boolean {
    return this.gone;
  }

  move(desired: { x: number; z: number }, deltaSeconds: number, intent: WalkIntent = {}): WalkStep {
    if (this.gone) return { translation: [0, 0, 0], grounded: false, crouched: this.low };
    const dt = Math.max(0, deltaSeconds);
    this.crouch(intent.crouch === true);
    if (intent.jump === true && this.onGround) {
      this.onGround = false;
      this.rising = WALKER.jump;
    }
    if (!this.onGround) this.rising = Math.max(this.rising - WALKER.gravity * dt, -WALKER.maxFall);

    const wanted = { x: desired.x, y: this.onGround ? 0 : this.rising * dt, z: desired.z };
    this.controller.computeColliderMovement(this.collider, wanted, undefined, SCENE_QUERY);
    const moved = this.controller.computedMovement();
    if (this.rising > 0 && moved.y < wanted.y - 1e-4) this.rising = 0;

    const before = this.at;
    const after: Point = [before[0] + moved.x, before[1] + moved.y, before[2] + moved.z];
    const lowest = after[1] - (this.onGround ? WALKER.snap : 0);
    const ground =
      this.rising > 0 ? null : groundAt(this.world, after, Math.max(before[1], after[1]) + WALKER.step, lowest);
    this.onGround = ground !== null;
    if (ground !== null) {
      after[1] = ground;
      this.rising = 0;
    }

    this.at = after;
    this.collider.setTranslation(centreOf(after, this.low));
    return {
      translation: [after[0] - before[0], after[1] - before[1], after[2] - before[2]],
      grounded: this.onGround,
      crouched: this.low,
    };
  }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    this.world.removeCharacterController(this.controller);
    this.world.removeCollider(this.collider, false);
    this.onDispose(this);
  }

  private crouch(down: boolean): void {
    if (down === this.low) return;
    if (!down && !roomAt(this.world, this.at, false, this.collider)) return;
    this.low = down;
    this.collider.setHalfHeight(halfHeightOf(down));
    this.collider.setTranslation(centreOf(this.at, down));
  }
}

function roomAt(world: RAPIER.World, feet: Point, crouched: boolean, except?: RAPIER.Collider): boolean {
  const hit = world.intersectionWithShape(
    centreOf(feet, crouched),
    IDENTITY,
    new RAPIER.Capsule(halfHeightOf(crouched), WALKER.radius),
    undefined,
    SCENE_QUERY,
    except,
  );
  return hit === null;
}

function groundAt(world: RAPIER.World, at: Point, from: number, lowest: number): number | null {
  const ray = new RAPIER.Ray({ x: at[0], y: from, z: at[2] }, { x: 0, y: -1, z: 0 });
  const hit = world.castRay(ray, from - lowest, true, undefined, SCENE_QUERY);
  return hit === null ? null : from - hit.timeOfImpact;
}

const FLOAT = WALKER.step + WALKER.gap;

function halfHeightOf(crouched: boolean): number {
  return ((crouched ? WALKER.crouchHeight : WALKER.height) - FLOAT - 2 * WALKER.radius) / 2;
}

function centreOf(feet: Point, crouched: boolean): { x: number; y: number; z: number } {
  return { x: feet[0], y: feet[1] + FLOAT + WALKER.radius + halfHeightOf(crouched), z: feet[2] };
}

const SPACING = 0.25;
const MAX_COVER = 0.03;
const EPSILON = 1e-4;

function quaternionFromY(angle: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) };
}
