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
