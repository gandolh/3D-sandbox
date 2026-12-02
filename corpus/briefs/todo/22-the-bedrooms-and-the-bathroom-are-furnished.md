# Task 22: The bedrooms and the bathroom are furnished

**Depends on:** 21 (the style, the shared materials and the models it adds).

**Builder:** Opus (interior design with a budget, the second half of task 21).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so). Read task 21 in `briefs/done/`: the
style, the placement rules and the budget arithmetic hold here too.

## Context

On 2026-12-02 the owner wrote: "About the interiors, could you also internally decorate them. Act like an interior
designer." Task 21 furnished the living room, the hall and the kitchen. This task does the night side of task 16's plan:

- **Bedroom 1**, 13.4 m², x -5.35 to -2.06, z -20.15 to -24.34. The chimney breast stands out of its north wall
  (x -4.45 to -2.95). Windows `w-f1` on the street wall (x -4.85 to -3.35) and `w-p2` on the west wall (z -22.9 to
  -21.7). Its door `d-bed1` is on the east wall near the north corner (z -23.2 to -24.1) and swings into the room.
- **Bedroom 2**, 13.5 m², x 2.12 to 5.35, z -20.15 to -24.34. Windows `w-f3` on the street wall (x 3.15 to 4.35) and
  `w-e1` on the east wall (z -21.9 to -23.5). Door `d-bed2` on the west wall (z -22.9 to -23.8).
- **Bathroom**, 5.8 m², x -1.94 to 0.14, z -20.15 to -22.94. A high window `w-f2` on the street wall (x -1.55 to
  -0.65, sill 1.3). Door `d-bath` on the east wall (z -21.3 to -22.1), swinging in.

## Decisions

All settled. None of them is open.

- **The same style as task 21**, quieter for sleeping: oak floors, white linen, one woven rug per bedroom, painted blue
  pieces, a carved plate or a picture, nothing on the floor that a sleepy walk to the door would hit.
- **Floors:** oak planks in both bedrooms (task 21's `oak_wood_planks` material, no new maps); small white ceramic tiles
  in the bathroom, Poly Haven `floor_tiles_08`.
- **Bedroom 1, the main bedroom.** A `bed` fixture 1.6 × 2.05 m with its headboard against the chimney breast (the
  warm wall, as a bed stood against the stove wall in a Romanian house), its foot towards the street window, kept clear
  of the door's swing (shift it west if the swing reaches it); a white linen duvet (procedural, about `#EDE7DC`) and an
  oak base. `painted_wooden_nightstand` on each side. A `wardrobe` fixture 1.8 m wide on the east wall from the street wall to
  the bed's foot, its doors opening where the bed is not, in a procedural painted white-grey. A `rug` fixture beside the bed in ambientCG `Carpet016`.
  `hanging_picture_frame_02` (a painted picture in a distressed white frame) above the headboard.
- **Bedroom 2, the guest or child's room.** `vintage_day_bed` (a carved day bed with a floral quilt, the most folk
  piece in the catalogue) along the north wall, east of the door's swing; a desk under the east window, `small_wooden_table_01`, with one
  `painted_wooden_chair_02` (from task 21); `painted_wooden_cabinet_02` (from task 21) as the bookcase; a `wardrobe`
  fixture 1.2 m wide on the west wall south of the door; a `rug` in `Carpet016`; two `carved_wooden_plate` (from task 21)
  on the wall over the day bed.
- **Bathroom.** A `bath` fixture 1.7 × 0.75 m along the north wall, clear of the door's swing; a `wc` on the west wall; a
  `basin` fixture with an oak cabinet on the street wall under the high window; sanitary ware in a procedural white
  ceramic (about `#F2F0EB`, roughness 0.15); a `wicker_basket_02` for laundry. The walls stay lime-plastered: tiling one
  face of a wall would need a material per wall face, which the schema does not have.
- **The budget.** At most **4 new models** here (`painted_wooden_nightstand`, `vintage_day_bed`,
  `small_wooden_table_01`, `hanging_picture_frame_02`, and `wicker_basket_02` only if one of the others falls through
  `npm run assets`), and at most **2 new textured materials** (the bathroom tiles and `Carpet016`). Together with task 21
  the house then holds at most 14 new models. The new models stay under 40,000 triangles (`wicker_basket_02` alone is
  17,850). Record `renderer.info.memory` and `renderer.info.render.triangles` on Greenhollow before and after.
- **Every slug goes through `npm run assets`**; the slugs above were listed by the Poly Haven and ambientCG APIs on
  2026-12-02.
- **Task 21's placement rules hold:** 0.9 m clear on routes, 0.6 m beside a bed, nothing in a door's swing or in front of
  a window below its sill, 2 cm off walls, models on the floor finish.

## Files you OWN

- `scenes/src/greenhollow.ts` (placements, fixtures, room floors and the new materials for these three rooms) and the
  generated `scenes/greenhollow.scene.json`
- `assets/verified.json`, `assets-src/DOWNLOADS.md` and the download scripts, as `npm run assets` regenerates them
- any test that pins Greenhollow's placements or contents, as the gate turns up (a grep on 2026-12-02 found none)
- `corpus/` pages for this task: the outcome, `log.md`, the Greenhollow table in [assets.md](../../wiki/assets.md)

## Files you must NOT touch

- `packages/*`, `apps/*`, the living room, hall and kitchen (task 21), the porch, the other scenes.

## Steps

1. Shots before: No roofs from above over the house, and an eye-level view of each of the three rooms, at 1280x800
   (light) and 390x844 (dark).
2. `npm run assets` with the new slugs, then `bash assets-src/download.sh`.
3. Floors, fixtures, placements, room by room. `npm run scenes` and `npm run solstice -- lint
   scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Walk each room against the placement rules; adjust.
5. Shots after, the same views, into `corpus/verify/2026-12-02-night-rooms/`, with the memory and triangle numbers.

## Acceptance

- [ ] The lint reports 0 errors and 0 warnings and `npm run assets` exits 0.
- [ ] The three rooms hold what the Decisions name, within the budgets, and the numbers are in the outcome.
- [ ] No door's swing is blocked and each bed has 0.6 m clear on its open sides.
- [ ] `npm run scenes` run a second time changes nothing.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the after shots.
- `bash assets-src/download.sh`, then `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): decorate the interiors like an interior designer. The style, every model and material, and
  the budgets are the controller's calls.
