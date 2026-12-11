# Task 35: The picture frame hangs over the bed and the living room's plates stand on the blidar

**Depends on:** 22 (Bedroom 1's furnishing), 26 (placements can tilt), 30 (blended glass with no alpha draws as clear glazing).

**Builder:** Sonnet: two scene edits in one file, one asset resolve, shots.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

Checked against the code on 2026-12-11.

- **Bedroom 1.** [Task 22](22-the-bedrooms-and-the-bathroom-are-furnished.md) planned `hanging_picture_frame_02` above the
  headboard and swapped it for three carved plates only because its glass drew as a black panel; the frame left the
  scene, `assets/verified.json` and the download script. [Task 30](30-blended-glass-with-no-alpha-draws-as-clear-glazing.md)
  fixed the glass (`isBlendWithoutAlpha` in `packages/geometry/src/assets.ts`: a blend with no alpha source draws at
  opacity 0.1). Today `scenes/src/greenhollow.ts` hangs `plate-bed-1..3` through the `bedPlate` helper
  (lines 536-538, 580-582) at `BED_PLATE_CENTRE` 1.45 m on the chimney breast's face, centred on `BED_1_X`, 0.31 m apart.
  The frame is landscape: Poly Haven lists it at 0.752 × 0.033 × 0.500 m (width, depth, height).
- **Living room.** `plate-1..3` hang on the wall beside the dresser (`plate()`, line 533; `PLATES_X` between the chimney
  breast and the dresser's west side, `PLATE_CENTRE` 1.6, `PLATE_Z = NIGHT_N - OFF_WALL`, line 308), because task 26
  found the dresser's hutch in the way at 1.6 m. The dresser is `painted_wooden_cabinet_02` at `DRESSER_X` -1.2,
  facing north (`FACES_NORTH`), `DRESSER_Z = NIGHT_N - OFF_WALL - 0.729 / 2`.
- **The dresser's shelves**, read from the glTF's vertex data on 2026-12-11 (model units are metres, y up, its front
  towards +z): the counter is at y 1.166, with the open hutch above it. The hutch's boards are 0.021 m thick; the first
  shelf's top is at **y 1.579** (board 1.558 to 1.579), the second shelf's underside at 1.872, so there is **0.293 m
  clear** above the first shelf; the third shelf's top is at 1.893 and its underside at 2.167. Each board is
  0.932 m wide (x -0.466 to 0.466) and runs from z -0.289 to -0.005, **0.284 m deep**; the carcass's outer back is at
  z -0.322, 0.033 m behind the boards' back edge. The whole model's depth is 0.729 m (z -0.322 to 0.407, the open door
  included), which is why `DRESSER_Z` halves it. In the scene the dresser's back stands 0.02 m off the wall face
  (`NIGHT_N`), so the first shelf spans world z `NIGHT_N - 0.053` (its back edge) to `NIGHT_N - 0.337` (its front).
- A carved plate is 0.272 wide × 0.038 thick × 0.269 across, modelled flat; at `rotationX` 90 its back lies on
  `position` and it stands 0.269 m tall about `position` (brief 26's convention), `FACE_OUT` in the scene file.

## Decisions

All settled, none open.

The owner, 2026-12-11: the frame "goes back over the bed as brief 22 first planned", the three plates over the bed come
down, and the living room's three plates "stand upright on the dresser's first shelf, against its back, centre about
1.72 m, the way plates sit on a blidar".

- **The frame.** `plate-bed-1..3` and the `bedPlate` helper go (and `BED_PLATE_CENTRE` if nothing else reads it). One
  placement `frame-bed-1`, `polyhaven/hanging_picture_frame_02`, takes their place: centred on `BED_1_X`, its back 0.02 m
  off the breast's face (`BED_1_BREAST + OFF_WALL`, as the plates were), `rotationY` `FACES_SOUTH`, no `rotationX`: the
  model is upright, so the builder confirms from the glTF's bounds which face carries the painting and sets
  `rotationY` so that face looks into the room. A placement's `position` is the bottom centre of the model, so its y is
  the frame's bottom: 1.2 m, which puts the 0.5 m frame's centre at 1.45 m (the plates' height) and its bottom edge
  0.2 m above the 1.0 m headboard. It is 0.75 m wide on a 1.6 m bed.
- **The plates.** `plate-1..3` move onto the first shelf: `rotationX` 90 (`hung`), `rotationY` `FACES_NORTH`,
  `position` x `DRESSER_X` plus -0.31, 0 and +0.31 (the existing `PLATE_SPACING`; the outer edges then sit 0.02 m inside
  the hutch's sides), y 1.714 (the shelf top 1.579 plus half the plate's 0.269, so the plate's rim stands on the board;
  the owner's "about 1.72" is this), z `NIGHT_N - 0.055`, which is the hutch boards' back edge (`NIGHT_N - 0.053`)
  with 2 mm to spare. The plate's front then stands about 0.09 m in from the board's 0.284 m depth, and its top is
  0.024 m under the second shelf. `PLATES_X` and `PLATE_Z` go if nothing else reads them. The dresser's z maths above
  assumes the prepared asset is centred on its footprint, as `DRESSER_Z` already does; the builder checks it with a
  scratch script on the prepared asset's bounds (the same way brief 22 measured), and if the numbers differ by more than
  a centimetre uses the measured ones and says so in the outcome.
- **Nothing else moves.** The two plates over the day bed, the rest of the living room, the glazing rule and the other
  scenes' files stay as they are.
- The frame goes through the repo's verify step again: `npm run assets` resolves its slug against the Poly Haven API,
  writes it back into `assets/verified.json` and the download scripts, and `bash assets-src/download.sh` fetches it. It
  is the one new model (note `assets-src/DOWNLOADS.md`'s totals before and after and put both in
  the outcome).

## Files you OWN

- `scenes/src/greenhollow.ts` and the regenerated `scenes/greenhollow.scene.json`
- `assets/verified.json`, `assets-src/DOWNLOADS.md`, `assets-src/download.sh`, as `npm run assets` regenerates them
  (`download-heavy.sh` is left as it was, as in tasks 21 and 22)
- `corpus/verify/2026-12-11-frame-and-plates/` (new), `corpus/wiki/assets.md` (the plates row: the frame is back over
  the bed, the living room's plates stand on the shelf), `corpus/wiki/decisions-interiors.md` (one line), `corpus/wiki/status.md`,
  `corpus/log.md`

## Files you must NOT touch

- `packages/*`, `apps/*`, the other Greenhollow placements, the other scenes' sources.

## Steps

1. Shots before: Bedroom 1 toward the bed, and the living room toward the dresser, at 1280x800 light, No roofs, the sun
   at 12:30 (the camera positions of `corpus/verify/2026-12-03-plates/` and `2026-12-02-night-rooms/`).
2. Edit `greenhollow.ts`: remove the bed plates, add `frame-bed-1`, move `plate-1..3`. Measure the prepared dresser and
   frame bounds as above.
3. `npm run assets`, then `bash assets-src/download.sh`. `npm run scenes` twice (the second changes nothing);
   `npm run solstice -- lint scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Shots after, the same views plus a close of the shelf and a close of the frame, into the verify folder. The painting
   shows through the frame's glass; the three plates stand on the board against the back, none floating or sunk, none
   touching the shelf above.
5. `npm run check` once at the end; the wiki, status and log lines.

## Acceptance

- [ ] `npm run assets` exits 0 with `polyhaven/hanging_picture_frame_02` in `assets/verified.json` and the download
      script, and no other model added or dropped.
- [ ] `plate-bed-1..3` are gone and `frame-bed-1` hangs over Bedroom 1's headboard, centred on the bed, its painting
      visible through the glass, its bottom 0.2 m above the headboard.
- [ ] `plate-1..3` stand upright on the dresser's first shelf, against its back, at y about 1.714, inside the hutch's
      sides, under the second shelf; none lies on the counter or hangs on the wall.
- [ ] The lint reports 0 errors and 0 warnings; a second `npm run scenes` changes nothing; only
      `greenhollow.scene.json` changed among the scenes, and only in those placements.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes. The test that jumps a walker in Bedroom 2
      (`packages/physics/test/world.test.ts`) still passes.

## Owner steps

- Look at the after shots.
- `bash assets-src/download.sh`, then `node cli.ts solstice deploy` from the vps-deploy checkout.

## Outcome (2026-12-11)

Built in 22b31e5, Ready for deploy, with the brief's numbers and one correction.

- **The frame's z.** A placement with no tilt is centred on its depth, unlike a tilted plate, whose back lies on
  `position`. At the brief's z the back would have been 3.5 mm off the wall, so half the frame's 0.033 m is added and its
  back stands 0.02 m off. The painting is on the model's +z, so `FACES_SOUTH` turns it into the room.
- **The dresser.** Rays cast through its mesh give the brief's numbers: shelf top 1.5792, the next shelf's underside
  1.8719, and a solid back panel whose face is at the boards' back edge. The plates stand 2 mm in front of it.
- **The asset list.** The scene build refuses a model that `assets/verified.json` does not list, and the list is made from
  the built scenes, so the slug was typed in once and then overwritten by `npm run assets`. One model added, none dropped:
  371.9 MB in 38 assets before, 374.0 MB in 39 after. `download-heavy.sh` is left as it was.
- **Shots** in [verify/2026-12-11-frame-and-plates](../../verify/2026-12-11-frame-and-plates/), 1280x800 light, No roofs,
  12:30: both rooms before and after, and closes of the frame and the shelf after. The hutch is in shade at that hour, so
  the plates are dark there; from the side they stand on the board and clear the shelf above.
- **Checks.** `npm run check` exits 0, the Bedroom 2 walker test with it. Not seen: a path-traced render.
