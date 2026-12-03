# Task 26: A placement can tilt, and the carved plates hang on the wall

**Depends on:** 21 (the three carved plates on the living room's dresser).

**Builder:** Opus (an additive field on placements read by the renderer, the colliders and the Inspector).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Task 21 (2026-12-03) furnished the living room, hall and kitchen. Its brief hung three `carved_wooden_plate` at
about 1.6 m on the wall, a Romanian painted-plate display, but a placement turns about y only (`rotationY` in
`packages/schema/src/document.ts:97`), and the plate is modelled flat (0.272 × 0.038 × 0.269 m). So the three plates
lie on the dresser's counter at y 1.182 instead (`scenes/src/greenhollow.ts`, the `plate()` helper and `plate-1..3`;
shot `corpus/verify/2026-12-02-day-rooms/after-1280-light-dresser-close.png`). Task 22 asks for two more plates on
the wall over the day bed, and would hit the same limit. Task 21's builder asked on its ticket whether a placement
should get a tilt; the controller answered yes (2026-12-03), with this brief.

`rotationY` is read in `packages/geometry/src/index.ts`, `packages/physics/src/colliders.ts` and `world.ts`,
`apps/web/src/engine/SandboxEngine.ts` and `apps/web/src/ui/Inspector.tsx` (and by scatter and fixtures, which keep
their own y turn and are not placements).

## Decisions

All settled. None of them is open.

- **A placement gains `rotationX`**, in degrees (the documents' unit), from -90 to 90, optional, absent meaning 0.
  It's additive, so no schema version bump. The model tilts about its own x axis first, then turns by `rotationY`
  (Euler order `YXZ`), so `rotationY` keeps meaning the direction a model faces.
- **Colliders follow the tilt.** A placement's collider box is computed from the tilted model's bounds. A tilted
  plate on a wall must not grow a collider that reaches into the room.
- **The Inspector shows the tilt** next to the turn, as a number field in degrees, the same way it shows `rotationY`.
- **The three plates hang.** `plate-1..3` move from the counter to the wall above the dresser, at about 1.6 m to their
  centre, upright against the wall (the tilt that stands the flat model face-out), 0.02 m off the wall face
  (`OFF_WALL`), with task 21's spacing. Their small `rotationY` twists stay, if they still read as hand-hung.
- **Nothing else changes.** No other placement takes a tilt; the other scenes' files stay byte-identical.

## Files you OWN

- `packages/schema/src/document.ts` (the field) and its tests
- the `rotationY` readers listed above, for placements only, and their tests
- `scenes/src/greenhollow.ts` (the `plate()` helper and the three plates), `scenes/greenhollow.scene.json`
  (regenerated)
- `corpus/verify/2026-12-03-plates/` (new), `corpus/wiki/decisions-interiors.md` (one line on the field),
  `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- Scatter, fixtures and impostors (they turn on their own)
- Any other Greenhollow placement, and the other scenes' sources

## Steps

1. A test first: a placement with `rotationX: 90` produces a transform whose local up axis lies along the facing
   direction, and its collider box matches the tilted bounds; no `rotationX` gives today's transform exactly.
2. The schema field and its validation message, then each reader.
3. Hang the plates; `npm run scenes` twice (the second changes nothing); `npm run solstice -- lint
   scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Shots: the dresser close and the living room toward the dresser, at 1280 light, before and after, into
   `corpus/verify/2026-12-03-plates/`. Task 21's shot script is in its handoff (the controller passes it on).
5. `npm run check` once at the end; status and log lines.

## Acceptance

- [ ] The step 1 test passes, and every existing placement test passes unchanged.
- [ ] `rotationX` outside -90 to 90 fails validation with a message naming the range.
- [ ] In the after shots the three plates hang on the wall above the dresser, face out, none lying on the counter.
- [ ] `npm run scenes` a second time changes nothing; only `greenhollow.scene.json` changed, and only in the three
      plates.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes. End move `ready_for_deploy`.

## Owner steps

- Look at the after shots.
- `node cli.ts solstice deploy` from the vps-deploy checkout (it can ship with 19 to 25).

## Owner decisions

- Asked 2026-12-02 (owner): "About the interiors, could you also internally decorate them. Act like an interior
  designer." Task 21's brief hung the plates on the wall.
- Controller's call (2026-12-03, answering ticket 3D-sandbox-21 question 1): placements gain a tilt, so the plates
  hang as designed and task 22 can hang its two.

## Outcome (2026-12-03)

Built in one session: `16a056d` (the field, the mesh, the colliders, the Inspector and the tests), `4e3ecce` (the plates
hung), `2ec408e` (the shots), `8c4a4b8` (two test lines typed for `typecheck:tests`).

- **The field.** `Placement.rotationX`: `Degrees.min(-90, …).max(90, …).optional()`, message "tilt: -90 to 90
  degrees", written after `rotationY`. No default, so a placement without it serialises as before; `schemaVersion`
  stays 1.
- **The convention.** The model tilts about its own x axis, through its origin (the bottom centre `prepareAsset`
  leaves), then turns by `rotationY`: Euler order `YXZ`. A tilt of 90 sends the model's +Y to its +Z, the front, so a
  model built flat with its face up stands face-out toward its facing; -90 turns the face to the wall. At 90 the model
  spans its own depth half up and half down from `position`, and its back lies on `position`, so `position` names the
  centre of a hung model's back.
- **The mesh.** `generateScene`'s `place()` runs scale, `rotateX` (only when the tilt is not 0), `rotateY`,
  `translate`, so an untilted placement's vertices are today's exactly. Picking, the selection box, the gizmo (translate
  only) and the path tracer all read these baked world-space meshes, so they follow the tilt with no change.
- **The colliders.** `placementBox(placement, size)` in `packages/physics/src/colliders.ts`, used by `deriveColliders`:
  still one box turned about y only (`world.ts`, the drop and the collider overlay need no change), sized and centred on
  the tilted model box's bounds in the turned frame; untilted, the same expressions as before. `placementCentre` gives
  the box centre's offset from `position`. A plate at tilt 90 is a slab 0.272 × 0.269 × 0.038 m whose back is on
  `position`.
- **The Inspector.** "Tilt" (°, step 5) under "Rotation"; shows 0 when absent, refuses a value past ±90, writes 0 as no
  tilt. "Drop to floor" takes its half extents and centre from the same two helpers, so a tilted model drops on its
  tilted box; untilted, the numbers are today's.
- **The plates.** `plate-1..3` hang upright at 1.6 m to their centre, `rotationX` 90 and `rotationY` 180 (facing north
  into the room), their backs 0.02 m off the wall face (`OFF_WALL`), 0.31 m apart, centred on the stretch of the
  dresser's wall between the chimney breast (x -2.95) and the dresser (x -1.70), 0.18 m clear of each. Not over the
  dresser: `painted_wooden_cabinet_02` is 2.57 m tall with a back panel across its full width 0.02 m off the wall and
  its first open shelf at 1.56 to 1.58 m, so a row at 1.6 m within its width would sit behind that panel and cross the
  shelf. Their y turns (20, -10, 35) are gone: on a wall a turn past about 8 degrees swings an edge into it, and a turn
  in the wall's plane would need a z rotation this brief does not add. Asked on the board which place the owner wants.
- **Greenhollow.** `greenhollow.scene.json` changed only in the three plates; a second `npm run scenes` changed none
  of the three files; the lint reports 0 errors and 0 warnings.
- **Tests.** `apps/web/test/placement-tilt.test.ts` (new): at a tilt of 90 a marker on the model's top lies along the
  facing for turns 0, 90, 180, -90 and 30 (a yaw of 90 tells `YXZ` from `XYZ`), and against it at -90; the hung model's
  back is on `position`; the collider's world box matches the mesh's bounds at tilts 90, 30 and -60 and turns 90, 180,
  -90 and 0, scaled 1.5; a hung plate's collider is the thin slab; no tilt and a tilt of 0 build today's vertices and
  today's collider exactly. `packages/physics/test/colliders.test.ts`: a box tilted 90 and facing east.
  `packages/schema/test/document.test.ts`: -90 to 90 round-trip; -90.5, 91, 180 and -360 fail at
  `subject.placements[0].rotationX` with the message; no tilt is written back. `apps/web/test/panels.test.tsx`: the
  Tilt field sits under Rotation, takes 90, refuses 120 and writes 0 as no tilt. Every existing placement test passes
  unchanged.
- **Shots** in [verify/2026-12-03-plates](../../verify/2026-12-03-plates/), 1280x800 light, No roofs, the sun at 12:30,
  before and after: the living room toward the dresser wall (task 21's camera) and the dresser close, re-aimed at
  [-1.78, 1.6, -27.6] → [-1.78, 1.35, -24.5], 30 mm, to take in the wall west of the dresser. After only: the plates
  close, and the plates from the side with the colliders shown. A check frame from a scratch copy with the middle plate
  at -90 shows its plain back and foot ring where 90 shows the carved face.
- **Deviations.** The plates hang beside the dresser, not above it (above). The y turns are dropped (above). The
  Dresser close camera is re-aimed, before and after alike. `apps/web/src/lib/physics.ts` re-exports the two helpers
  for the Inspector, and the step 1 test lives in `apps/web/test/` because it needs the geometry and the colliders
  together; neither file is in the brief's list.
- **Checks.** `npm run check` exit 0 at `8c4a4b8` (72 test files, 1,272 tests). Not seen: a path-traced render
  (software GL never finishes one), the 390 px frames (the 3D view is 0 px wide there).
