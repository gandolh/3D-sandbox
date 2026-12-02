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

## Outcome

Built 2026-12-02. G toggles Fly and Walk. `packages/physics` has a `Walker` (`PhysicsWorld.createWalker(feet)`,
`standingSpotBelow(eye)`, `WALKER`): Rapier's kinematic character controller on a capsule 1.75 m tall with a radius of
0.25 m and the eye at 1.62 m, sliding along walls, gravity 9.81 m/s² capped at 20 m/s, a 4.5 m/s jump from the ground,
steps up to 0.3 m and the ground followed down 0.3 m, and a crouch to a 1.15 m capsule with the eye at 1.0 m that
stands only where the full capsule fits. `engine/walking.ts` drives it from the frame loop with `walkDelta` (2 m/s, 4
with Shift) and `walkIntent` (Space jumps, either Ctrl crouches); `SandboxEngine` gets `walkOn`, `walkOff`,
`rebuildWalk` and `cameraMode`. The Viewport binds G through `bindCameraKeys`, loads the physics engine on the first G,
rebuilds the walker on each edit and ends the lens label with "Fly" or "Walk". The calls are in
[decisions-web.md](../../wiki/decisions-web.md), "Walk" and "Picking a shot hands the keys to the view".

- **Commits:** 01e1bb6 "Add a walker to the physics world: a capsule that slides, jumps and crouches" (step 1; on its
  own it sinks into the terrain, see the deviation), 1732034 "Float the walker's capsule above the step and find the
  ground by ray" (step 1, the fix), 4d48141 "Walk mode in the engine: the walker steps in the frame loop" (step 2),
  40e6738 "G switches between Fly and Walk, and the corner says which" (step 3), f3b19a9 "Picking a shot hands the keys
  back to the view" (the controller's extra), 94e0c7c "Keep the focus outline off the view" (found while trying it).
- **Checks run:** `npm run check` exits 0 at 94e0c7c (12 steps, 63 files, 950 tests). The walker tests on Greenhollow:
  the front door is passable, the solid front wall and the garden wall's solid stretches stop it, a jump rises about a
  metre and lands, crouching under nothing then standing works, no stand-up under a low beam, a 0.2 m step is climbed
  and a 0.5 m one stops it, a 0.2 m drop stays grounded and a 1 m drop falls and lands, and a walker standing still on a
  grid of terrain and floor points stays within a centimetre. Also `walking.test.ts`, `camera-keys.test.ts`,
  `camera-key-rules.test.tsx` (G, `takesLetters`, typeahead) and `shot-menu-focus.test.tsx`. The web build keeps Rapier
  in the lazy chunk. The dev app on Greenhollow in headless Chromium on SwiftShader, with the camera's position read
  from the engine, on the code of f3b19a9 (94e0c7c only adds a class to the canvas; the final shots were taken with
  it): G at the gate ("Loading the physics engine…", then "Walking", eye 1.62 m), the pergola, through the front door
  (sliding off the jamb past `P-hall-e`), the hall, `d-living`, the living room across to `W-04`, through `d-porch` onto
  the porch; the solid front wall holding it at z -19.59 through 6 s of W; a jump, a crouch (eye 1.0 m, back to 1.62 m),
  an edit (Context) while walking, G again and Space flying up; G inside mass `n-02` and past the terrain's edge staying
  in Fly with their messages; G during a running render doing nothing; picking a shot putting focus on the view.
- **Checks skipped:** the 390x844 dark shots: the app has no phone width, and at 390 the canvas is not visible (already
  under Open in [status.md](../../wiki/status.md)); the dark HUD was shot at 1280x800 instead. A real Android phone.
  G with the plan open is covered by unit tests only. A second G while the engine loads, a plan or render opening
  during that load ("Stayed in Fly") and only the latest rebuild landing are read from the code, not run. Walking
  through hedges and posts was not tried (runs have no colliders, accepted in the brief).
- **Owner steps:** `node cli.ts solstice deploy` from the vps-deploy checkout (web client only).

The shots are in [verify/2026-12-02-walk](../../verify/2026-12-02-walk/): Greenhollow with the solar clock at 12:30,
1280x800. Light: the Approach shot in Fly, G at the gate in Walk, through the front door in Walk, and Fly again after
G and Space. Dark: the Approach shot in Fly and in Walk.

Deviations:

- The controller's extra, ruled on 3D-sandbox-13: picking a shot hands the keys back to the view. `Select` takes
  `focusAfterPick`, used by the popup's `finalFocus` only after a pick (`apps/web/src/components/ui/Select.tsx:19`);
  the shot menu points it at the canvas (`apps/web/src/ui/Toolbar.tsx:181`, `viewForKeys` in
  `apps/web/src/ui/cameraKeyRules.ts:51`), which is now focusable from script. Tested in `shot-menu-focus.test.tsx`.
- Step and snap are not the controller's own options. Standing on Greenhollow's 280 m terrain box the controller let
  the capsule sink (0.26 m in one frame at (10, 10); 2 of 289 grid points standing, 13 walking), reporting no collision
  once a frame started within its gap of the ground. The capsule's bottom floats 0.3 m above the feet and a ray finds
  the ground, so step, snap and gravity keep the brief's numbers (`packages/physics/src/world.ts:279`, `:368`, `:374`).
- G is also left to a focused select, whose closed trigger takes letters as typeahead (`takesLetters`,
  `apps/web/src/ui/cameraKeyRules.ts:44`); otherwise G on the shot menu or the scene picker would pick "Garden
  three-quarter" or Greenhollow as well as switch.
- Framing a shot and loading another scene go back to Fly (`apps/web/src/engine/SandboxEngine.ts:441`, `:148`); the
  brief is silent. Asked on the board.
- The canvas takes no focus outline (`apps/web/src/ui/Viewport.tsx:328`): once focusable, a click in the view focused
  it and Chrome drew the accent outline round the whole view at the first key.
- Files the brief does not name: `engine/walking.ts` (new), `engine/firstPersonControls.ts` (`yaw` and `routeMoves`,
  lines 45 and 49, since the brief predates its split out of `SandboxEngine`), `ui/cameraKeyRules.ts`,
  `components/ui/Select.tsx`, `ui/Toolbar.tsx` and their tests. `SandboxEngine.ts` is 582 lines, up from 547, above
  check-structure's 400-line warning, which it was already over.
- The status messages: "Walking", "Flying", "The camera is inside something solid", "Nothing to stand on below the
  camera", "No room to stand below the camera", "Stayed in Fly" (a plan or a render opened while the engine loaded)
  and "Could not load the physics engine, so walking is unavailable".
