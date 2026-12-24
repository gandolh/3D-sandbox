# Task 55: Drop to floor stands a model on the finish and the rug

**Depends on:** none.

**Builder:** Sonnet: one lookup in the physics package and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

"Drop to floor" leaves a model slightly inside the floor. In a room with a floor finish it sinks 1 cm, and on a rug 2
cm.

A finish is drawn 1 cm above the slab and has no collider, by decision (`corpus/wiki/decisions-interiors.md:18-21`),
and the
colliders leave rugs out (`packages/physics/src/colliders.ts:60`). So `dropToRest`
(`packages/physics/src/world.ts:114-158`) puts
a model on the slab. Greenhollow's `stove-hearth`, raised to 1.5 m and dropped, came to rest at 0; the scene has it at
0.01.
Seen by the builder of brief 47. The rug was read in the code: the scene has `table-low` on it at 0.02.

## Decisions

All settled. None is open.

- **No collider is added.** The finish has none by decision, and walking and the collider overlay depend on that.
- **`PhysicsWorld.create` keeps a list of what lies on the floor:** each room with a `floor`, at its level's elevation
  plus
  `FLOOR_FINISH`, and each rug, by `fixtureFootprint`, at its top. Both come from `packages/schema`, which the
  package already uses.
- **When a model rests on a slab, its height is the highest of these surfaces under it,** if that lies at most 3 cm
  above the
  slab. The points that `surfaceBelow` already probes decide what is under it, so a model half on a rug stands on the
rug.
- **Only a slab is raised.** A model on a table, a fixture or the lawn stays where it is today.
- **The line "stove-hearth settled on …" doesn't change:** it still names the slab.
- **Stored data stays as it is:** a scene is only changed by a press on the button, one undo step, as today. No scene
  file is
  rebuilt or corrected.

## Files you OWN

- `packages/physics/src/world.ts`, and `packages/physics/src/colliders.ts` if the list is made there
- `packages/physics/test/world.test.ts`
- `corpus/wiki/decisions-interiors.md` (one line under "Furnishing a room")

## Files you must NOT touch

- `scenes/`, `packages/schema/src/`, `packages/geometry/src/`, `apps/web/src/ui/Inspector.tsx`

## What to do

1. Tests first: a room with a finish, one without, a rug on a finish, a model half on a rug, a rug on another level, a
   model
   dropped onto a table that stands on a rug, and a model dropped onto the terrain.
2. Make the change. A world built by `fromColliders` has an empty list and works as today.
3. In the browser: raise `stove-hearth` and `table-low` of Greenhollow to 1.5 m and drop each.

## Acceptance

- `stove-hearth` comes back to Y 0.01 and `table-low` to Y 0.02, the heights in `scenes/greenhollow.scene.json`.
- The tests that were in `packages/physics/test/world.test.ts` and `apps/web/test/walking.test.ts` pass unchanged.
- `npm run scenes` changes no scene file.
- `npm run check` exits 0.
