# Task 19: Greenhollow's porch becomes a wooden prispă

**Depends on:** 16 (the new plan) and 18 (the veranda run and the shed roof). 12 (the terrain cut) and 17 (assets on the
live site) should land first, or the deck flickers and the wood shows as flat colour on the live site.

**Builder:** Opus (scene authoring with a look to judge, new materials to verify).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "The porch should be with wooden walls about half human size and woody style. Inspire
from romanian architectural style."

Greenhollow's porch today (`scenes/src/greenhollow.ts`) runs along the house's west wall `W-04`, 4 m deep and 8 m long:

- `slab-porch`, `rect(-9.5, -31, 4, 8)` (x -9.5 to -5.5, z -31 to -23), 0.2 m of `slab-concrete`, covered entirely by
  the brick paving `pave-porch` (x -10.2 to -5.5, z -31.4 to -22.6), so what you see is brick;
- `porch-posts`, a `colonnade` run in `steel-dark` along x = -9.5 and then z = -31, 2.7 m high: two rows of 8 cm posts;
- `roof-porch`, a `flat` roof in `roof-zinc` at 2.7 m, footprint x -9.9 to -5.3, which also reaches 5 cm past the
  house wall's inside face into the rooms;
- the porch door `d-porch` (z -30.2 to -29.1) into the living room, and the garden path `pave-garden-path` leaving the
  porch's north edge at x -8.3 to -7.2.

The Romanian reference is the "prispă" of Maramureș and Bucovina houses: a wooden veranda along the house, square oak
posts with curved brackets under a beam, a parapet of vertical boards at about hip height between the posts, a plank
floor, and the roof running down and away from the house in wooden shingles ("șindrilă"). The eaves are low. The owner
picked the Banat reading of it on 2026-12-02: the plain boarded prispă of the houses around Timișoara (where
Greenhollow's site is), under the same clay tile as the house.

## Decisions

All settled. None of them is open.

- **The low wooden walls are `Wall`s 0.9 m high and 0.08 m thick** in a new `porch-boards` material, on the porch's
  three open sides, joined at their corners (shared endpoints, so they mitre):
  - west, (-9.5, -23.0) → (-9.5, -31.0), closed;
  - north, (-9.5, -31.0) → (-5.65, -31.0), with a full-height gap (a door opening, sill 0, height 0.9) 1.1 m wide at
    offset 1.2, so x -8.3 to -7.2, where the garden path leaves;
  - south, (-9.5, -23.0) → (-5.65, -23.0), with the same gap at offset 1.4, so the front lawn has a way in.
  They stop at the house wall's outside face (x = -5.65), so they form their own structure for roof association and
  do not poke into the house. 0.9 m is half a person's height, which is what the owner asked for. They get colliders, so
  task 14's walk stops at them.
- **The posts are a `veranda` run** along x = -9.5 from z -23 to -31: posts 0.16 m square, 2.0 m bays (five posts), in a
  new `wood-oak-dark` material, with the beam and knee braces the kind draws. Its `height` is wherever the beam meets the
  roof's underside (about 2.16 m with the roof below). The north run along z = -31 goes: a lean-to's sides are rakes,
  and a level beam there would leave a wedge-shaped gap under the sloping roof.
- **The roof is a `shed`** in the house's `roof-clay-tile` material: footprint x -9.9 to -5.65 and z -31.4 to -22.6, `fall: 270`
  (down toward the west), pitch 9°, `baseElevation` 2.10 (task 18's datum: the underside at the low eave). Its underside
  is then 2.16 m over the posts and 2.77 m at the house wall, within 0.5 m of the level's 3.0 m top, as the lint's host
  match needs; its top is 3.02 m at the house wall, under the main roof (3.27 m there), and 2.97 m where it passes the
  main roof's eave line at x = -6.0, under that eave (3.0 m). `overhang: 0`, because the house side has none: in a copy
  of the scene with these three walls and this footprint (still `flat`), the lint passed with 0 and failed with today's
  0.3, and it associated the roof with the three low walls. `roof-porch` keeps its id.
- **The floor is planks:** `slab-porch` takes a new `porch-deck` material (it may share the `porch-boards` maps), and
  `pave-porch` is removed so the deck shows. `pave-garden-path` starts at the deck's edge (z -31.0 instead of -31.4).
  No scatter field overlaps either polygon, so no instance moves.
- **Materials** (each with a `baseColor` for when maps are missing, which is what a clone without downloads shows):
  - `wood-oak-dark`, posts, beam, braces: ambientCG `Wood049`, base colour about `#4E3524`;
  - `porch-boards` and `porch-deck`: Poly Haven `brown_planks_09` (tagged deck, raw wood), about `#8A6A4A`;
  These slugs were listed by the Poly Haven and ambientCG APIs on 2026-12-02. `npm run assets` is the check: it exits
  non-zero on a slug that does not resolve. If one fails, take another from the same search and say which.
  `roof-zinc` goes if nothing else uses it.
- **A bench on the prispă:** one `polyhaven/painted_wooden_bench` (already in the manifest, so nothing new to download)
  against the house wall between `w-p1` and `w-p2`, facing west, the "laviță" a prispă always has.
- **Plain boards and the house's clay tile, the Banat look** (owner, 2026-12-02). The parapet is plain vertical
  boarding with no fretwork slots, and the porch roof takes the house's `roof-clay-tile`, so no new roof material is
  added. The Maramureș shingles and the fretwork were the alternatives the owner turned down.

## Files you OWN

- `scenes/src/greenhollow.ts` and the generated `scenes/greenhollow.scene.json`
- `packages/drawing/test/__snapshots__/plan-greenhollow-ground.svg` (the low walls appear on the sheet)
- `assets/verified.json`, `assets-src/DOWNLOADS.md` and the download scripts, as `npm run assets` regenerates them
- tests that read Greenhollow's porch: `apps/web/test/shared-primitives.test.ts` takes the colonnade's material from
  Greenhollow (`runs.find((r) => r.kind === "colonnade")!`), which no longer exists; give it its own material. Any other
  test that pins Greenhollow's contents, as the gate turns up (a grep on 2026-12-02 found no other)
- `corpus/` pages for this task: the outcome, `log.md`, the Greenhollow row in [assets.md](../../wiki/assets.md)

## Files you must NOT touch

- `packages/*/src` (task 18 owns the kinds), the other scenes, the house's rooms and walls from task 16.

## Steps

1. Shots before: the "Porch, evening" shot framed in the dev app, a view along the porch from the garden path, and No
   roofs from above, at 1280x800 (light) and 390x844 (dark).
2. Materials and `npm run assets`; then `bash assets-src/download.sh` so the dev app shows the maps.
3. The walls, the veranda, the roof, the deck, the path, the bench. `npm run scenes` and `npm run solstice -- lint
   scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Check where the beam meets the roof: no gap and no overlap over 2 cm at any post. Walk the porch in task 14's walk
   mode if it has landed (in through the north gap, out through the south one, stopped by the boards).
5. Update the Greenhollow plan snapshot and the shared-primitives test; shots after, the same three, into
   `corpus/verify/2026-12-02-porch/`.

## Acceptance

- [ ] The lint reports 0 errors and 0 warnings and `npm run assets` exits 0.
- [ ] The porch has boarded walls 0.9 m high on three sides with the two gaps, five oak posts with braces under a
      clay-tile lean-to, a plank floor and a bench, and nothing of the porch reaches inside the house.
- [ ] `npm run scenes` run a second time changes nothing; the other scenes' snapshots are unchanged.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after shots.
- `bash assets-src/download.sh`, then `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): wooden walls about half a person high, woody, inspired by Romanian architecture. The prispă
  reading, the wall height of 0.9 m, the lean-to, the wood materials and the bench are the controller's calls.
- Asked 2026-12-02 (owner, through the controller): which regional look. Answer: Banat, the house's clay tile roof
  with plain vertical boards at about 0.9 m.

## Outcome (2026-12-03)

Built across two sessions: `f81f8b4` (before shots), `55a2f2b` (the post-width test's colonnade takes `steel-dark`),
`61fc0b7` (the porch), `3c98ba4` (beam, roof and house-face test) on 2026-12-02; the second session audited every step
against them and added `271563e` (the walk) and `5bcf829` (after shots). No `packages/*/src` file changed.

- **The porch** (`scenes/src/greenhollow.ts`). Walls `porch-w`, `porch-n` (gap `gap-garden`, offset 1.2) and `porch-s`
  (gap `gap-lawn`, offset 1.4), 0.9 m high and 0.08 m thick in `porch-boards`, mitred at the west corners and ending at
  x -5.65. The veranda `porch-posts`: x -9.5 from z -23 to -31, 0.16 m posts at 2.0 m bays (five), `height` 2.165, in
  `wood-oak-dark`. `roof-porch` is a `shed` in `roof-clay-tile`: footprint x -9.9 to -5.65, z -31.4 to -22.6, `fall`
  270, pitch 9°, `baseElevation` 2.10, `overhang` 0. `slab-porch` takes `porch-deck`; `pave-porch` is gone and
  `pave-garden-path` starts at z -31.0. `bench-porch` (`painted_wooden_bench`) at (-5.95, 0, -24.1), `rotationY` -90,
  faces west; its model spans z -24.68 to -23.51 and x -6.19 to -5.70, so it stands between `w-p1` (ends at z -25.2)
  and the south boards, 4.6 cm off the house wall. `w-p2` (z -22.9 to -21.7) lies just south of the porch. The
  colonnade, `PORCH_EAVE` and `roof-zinc` went.
- **Materials.** `wood-oak-dark` (ambientCG `Wood049`, `#4E3524`), `porch-boards` and `porch-deck` (Poly Haven
  `brown_planks_09`, `#8A6A4A`, one set of maps). `npm run assets` resolved all 21 assets (exit 0 on 2026-12-03); it
  rewrites `verified.json`'s date and puts two comments back into `download-heavy.sh`, and that churn was not kept.
- **Where the beam meets the roof** (`packages/geometry/test/greenhollow-porch.test.ts`). At each of the five posts,
  rays 1 mm inside each beam face and on its centre line: the soffit is 14.2 mm under the beam top at the outer face,
  1.6 mm under it on the centre line and 10.9 mm over it at the inner face, the same at every post. The same file
  checks that the boards, posts and roof stop at x -5.65 and that the boards stand 0.9 m.
- **The walk** (`packages/physics/test/world.test.ts`, "walking on Greenhollow" › "on the porch"), with the walker the
  walk mode drives: off the garden path through the north gap, across the deck and out through the south gap on one
  line at x -7.65; from the deck into a solid stretch of the west, north or south boards it stops a capsule's radius
  from their face. A gap is a door as tall as its wall, so it leaves no lintel collider. Not walked in the browser;
  a jump over the boards was not tried.
- **Shots** in [verify/2026-12-02-porch](../../verify/2026-12-02-porch/), before and after, at 1280x800 light ("Porch,
  evening", along the porch from the garden path, the porch from above with No roofs) and 390x844 dark. The two
  camera-only shots were added by the test browser to the served Greenhollow module; no repo file changed. At 390 the
  3D view still measures 0 px wide (canvas client width 0), so those frames show only the chrome.
- **The plan sheet is unchanged.** `subjectWalls` (`packages/drawing/src/plan.ts:153`) draws the house envelope and
  the walls inside its box, and the boards stand outside it, so `plan-greenhollow-ground.svg` did not change and the
  Steps' "the low walls appear on the sheet" does not hold. `packages/*/src` is outside this task.
- **Open: the boards run horizontally.** The owner asked for plain vertical boards. `brown_planks_09`'s planks run
  across the image and a wall face maps the image's width along the wall, so the parapet shows horizontal planking.
  The schema has no texture rotation; asked on the board.
- **Checks.** `npm run solstice -- lint scenes/greenhollow.scene.json`: 0 errors, 0 warnings. `npm run scenes` twice:
  the tree stayed clean. `npm run assets`: exit 0. `npm run check`: exit 0 (70 test files, 1055 tests, `plan-unchanged`
  among them). Not seen: a path-traced render (software GL never finishes one).
