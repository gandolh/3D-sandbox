import type { PhysicsWorld } from "@solstice/physics";
import { type CuboidCollider, deriveColliders, type PlacementSizes } from "@solstice/physics/colliders";

export { placementBox, placementCentre } from "@solstice/physics/colliders";
import type { SceneDocument } from "@solstice/schema";

export interface PhysicsInputs {
  doc: SceneDocument;
  revision: number;
  sizes: ReadonlyMap<string, readonly [number, number, number]>;
}

let cached: { inputs: PhysicsInputs; world: PhysicsWorld } | null = null;
let engine: typeof import("@solstice/physics") | null = null;

export const physicsReady = (): boolean => engine !== null;

const sameInputs = (a: PhysicsInputs, b: PhysicsInputs): boolean => {
  const keys = Object.keys(a) as (keyof PhysicsInputs)[];
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => a[key] === b[key]);
};

export async function physicsFor(inputs: PhysicsInputs): Promise<PhysicsWorld> {
  if (cached !== null && sameInputs(cached.inputs, inputs)) return cached.world;
  cached?.world.dispose();
  engine ??= await import("@solstice/physics");
  const world = await engine.PhysicsWorld.create(inputs.doc, sizesFromMap(inputs.sizes));
  cached = { inputs, world };
  return world;
}

export const collidersFor = (doc: SceneDocument, sizes?: PlacementSizes): CuboidCollider[] =>
  deriveColliders(doc, sizes);

export const sizesFromMap = (sizes: ReadonlyMap<string, readonly [number, number, number]>): PlacementSizes => ({
  get: (id) => sizes.get(id),
});

export function disposePhysics(): void {
  cached?.world.dispose();
  cached = null;
}
