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
floor, and the roof running down and away from the house in wooden shingles ("șindrilă"). The eaves are low.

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
- **The roof is a `shed`** in a new `roof-shingle` material: footprint x -9.9 to -5.65 and z -31.4 to -22.6, `fall: 270`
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
  - `roof-shingle`: ambientCG `WoodSiding011` (one of the four ambientCG returns for "shingles"), about `#6B5442`.
  These slugs were listed by the Poly Haven and ambientCG APIs on 2026-12-02. `npm run assets` is the check: it exits
  non-zero on a slug that does not resolve. If one fails, take another from the same search and say which.
  `roof-zinc` goes if nothing else uses it.
- **A bench on the prispă:** one `polyhaven/painted_wooden_bench` (already in the manifest, so nothing new to download)
  against the house wall between `w-p1` and `w-p2`, facing west, the "laviță" a prispă always has.
- **Controller's call (owner may overrule): plain boards.** The parapet is plain vertical boarding. The alternative is
  the cut-out fretwork of some Maramureș parapets, as a row of narrow openings in each wall (about 0.06 m by 0.3 m every
  0.25 m); it costs a CSG cut per slot.
- **Controller's call (owner may overrule): wooden shingles on the porch roof**, the Maramureș look the owner's "woody
  style" points to. The alternative is the house's clay tile (`roof-clay-tile`), which is what Banat houses near
  Timișoara, where Greenhollow's site is, would use.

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
      shingled lean-to, a plank floor and a bench, and nothing of the porch reaches inside the house.
- [ ] `npm run scenes` run a second time changes nothing; the other scenes' snapshots are unchanged.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after shots, and say whether you want the fretwork slots or the clay tile instead.
- `bash assets-src/download.sh`, then `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): wooden walls about half a person high, woody, inspired by Romanian architecture. The prispă
  reading, the wall height of 0.9 m, the lean-to, the materials, the bench, plain boards and shingles are the
  controller's calls.
