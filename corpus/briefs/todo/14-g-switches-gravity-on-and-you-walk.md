# Task 14: G switches gravity on, and you walk

**Depends on:** 13 (the first-person camera).

**Builder:** Opus (a character controller in the physics package, driven from the engine's frame loop).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "We should change if gravity applies or not by pressing G."

After task 13 the camera flies freely. The physics package already has what walking needs, but only uses it to drop
furniture: `packages/physics/src/world.ts` builds a Rapier (`@dimforge/rapier3d-compat` 0.20.0) world of fixed bodies
from `deriveColliders` (`colliders.ts`): the terrain as a box whose top is y = 0, each wall cut around its openings (a
door with a sill of 0 leaves a gap you can walk through), each slab as a box, each building mass, and each placement
whose model size is known. Runs (hedges, fences, posts) have no colliders. The web app loads the engine lazily and
caches one world per document (`apps/web/src/lib/physics.ts`, `physicsFor`), and the Inspector's drop to floor uses it.
No key uses G today, in the 3D view or the plan.

## Decisions

All settled. None of them is open.

- **G toggles between Fly (no gravity, task 13) and Walk (gravity and collisions).** Fly is the default on load. The
  mode is a view setting: not saved in the document, not undoable, kept for the session only.
- **Walk uses Rapier's kinematic character controller** (`world.createCharacterController`): a capsule 1.75 m tall
  with a radius of 0.25 m, the eye at 1.62 m, autostep up to 0.3 m (a slab edge, a step, a floor finish), snap to the
  ground within 0.3 m, sliding along walls. Gravity is 9.81 m/s²; a fall is capped at 20 m/s.
- **The physics package gets a small public API for it**, for example `PhysicsWorld.createWalker(position)` returning a
  walker with `move(desired, deltaSeconds)` (the corrected translation and whether it is grounded) and `dispose()`. The
  Rapier objects stay inside the package, as they do now.
- **Keys in Walk.** WASD move along the ground at 2 m/s, 4 m/s with Shift. Space jumps (4.5 m/s upward, only when
  grounded). Ctrl crouches while held: the eye drops to 1.0 m, the capsule shortens, and it only stands up again where
  there is room. E and Q do nothing in Walk. The mouse and touch work as in Fly.
- **Switching on.** Pressing G casts a ray down from the camera. If it finds a surface, the walker is placed standing on
  it with the eye at 1.62 m; if the camera is inside a collider or above nothing, the mode stays Fly and the status line
  says why ("Nothing to stand on below the camera"). The physics engine loads on the first G, with "Loading the physics
  engine…" in the status line, as drop to floor does.
- **Switching off** keeps the camera where the eye is, and flying resumes from there.
- **Edits rebuild the walker.** When the document changes, the cached world is replaced (`physicsFor`), and the walker
  is recreated at its last position.
- **The current mode shows in the corner HUD** beside the lens ("Fly" or "Walk"), so the state of G is visible.
- **G is ignored** where the other 3D keys are (text field, plan open, Ctrl, Alt or Meta held) and during a render.
- **Known gap, accepted:** runs have no colliders, so you walk through hedges and porch posts. Walls (the porch's low
  walls in task 19 included), slabs, masses and furniture with known sizes stop you.

## Files you OWN

- `packages/physics/src/world.ts` (the walker) and `packages/physics/test/world.test.ts`
- `apps/web/src/engine/SandboxEngine.ts`, `apps/web/src/engine/cameraKeys.ts`, `apps/web/src/lib/physics.ts`
- `apps/web/src/ui/Viewport.tsx` (the G key and the HUD label)
- `corpus/` pages for this task: the outcome, `log.md`, a "Walk" paragraph under the camera in
  [decisions-web.md](../../wiki/decisions-web.md)

## Files you must NOT touch

- `packages/physics/src/colliders.ts` (what collides stays as it is), the scene files, the plan view.

## Steps

1. The walker in the physics package, with a Node test on Greenhollow: standing at the front door's outside, walking
   north through `d-front` gets into the house; walking into a solid stretch of `W-01` does not pass it; a jump lands
   back on the floor; crouching under nothing then standing works.
2. The engine: the Walk mode, its frame-loop step, switching on and off, rebuilding on edits.
3. The Viewport: G, the HUD label, the status messages.
4. Try it by hand in the dev app on Greenhollow: G at the gate, walk the pergola, through the front door, through the
   house to the porch door, jump, crouch, G again and fly up. Shots at 1280x800 (light) and 390x844 (dark) of the HUD
   in each mode into `corpus/verify/2026-12-02-walk/`.

## Acceptance

- [ ] The walker test passes (door passable, wall solid, jump, crouch).
- [ ] In the dev app G toggles Fly and Walk, the HUD says which, and walking goes through doors and not through walls.
- [ ] G above nothing or inside a wall stays in Fly with the status message.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): G changes whether gravity applies. The Rapier controller, the body and eye sizes, the
  speeds, Space as jump and Ctrl as crouch in Walk, Fly as the default and the HUD label are the controller's calls.
