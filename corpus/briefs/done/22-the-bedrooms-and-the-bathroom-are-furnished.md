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

## Outcome (2026-12-03)

Built in one session: `76a2a32` (the furnishing and the asset list) and `5ca017d` (the shots). Steps 2 and 3 share a
commit, as in task 21: `npm run assets` reads the built scene, so the asset list and the scene only agree together.

- **Floors.** Both bedrooms take `oak-planks` (task 21's material, boards north to south, no new maps); the bathroom
  takes `bath-tiles`, Poly Haven `floor_tiles_08` at a 0.75 m tile, so its 5 x 5 squares are 15 cm tiles. The map is
  beige rather than white, and a mapped material ignores `baseColor`, so the floor reads as pale warm ceramic.
- **Bedroom 1.** `bed-1`, a `bed` fixture 1.6 x 2.05 m, oak base (`oak-planks`) and a white linen duvet (`linen-white`,
  procedural `#EDE7DC`), its headboard 0.02 m off the chimney breast and its foot to the street. `d-bed1` is hinged at
  its south jamb (-2.00, -23.20) and its leaf reaches x -2.90, so the bed shifts 0.08 m west of the breast's axis to
  x -3.78: its east side then keeps 0.92 m to the wall, the leaf clears it by 0.09 m, and the headboard still lies on
  the breast (0.13 m past its west edge, 0.03 m inside its east edge). `nightstand` (`painted_wooden_nightstand`, drawers to
  the room) stands at the head on the window side, 0.03 m from the bed and 0.02 m off the north wall. `rug-bed-1`, 0.7 x
  1.6 m in `rug-wool` (ambientCG `Carpet016`, a cream wool), lies beside the bed on that side. `wardrobe-1`, 0.9 m wide
  in `wardrobe-white` (procedural `#D7D5CD`), stands on the east wall at the street corner, doors to the west where the
  bed is not. Three `carved_wooden_plate` (`plate-bed-1..3`) hang on the breast over the headboard, `rotationX` 90 and
  facing south, 0.31 m apart, centred on the bed at 1.45 m: 0.32 m above the 1.0 m headboard.
- **Bedroom 2.** `d-bed2` swings into the hall (its leaf reaches x 1.16), so the room has no swing to keep clear; the
  day bed keeps the doorway's approach instead. `day-bed` (`vintage_day_bed`, 1.973 x 1.127 x 0.855 m, its back at -z)
  stands 0.02 m off the north wall from x 3.17, 1.05 m in from the door wall, to 5.14. Its back tops out at 1.127 m, 0.05
  to 0.15 m off the wall, so the two plates (`plate-day-bed-1..2`) hang at the house's 1.6 m, 0.34 m clear of it, 0.4 m
  apart and centred on it; the 1.6 m the controller named was available. `desk` (`small_wooden_table_01`) stands on the
  east wall under `w-e1`, scaled 1.43 to 1.31 x 0.63 m with a 0.76 m top, its north end 0.62 m south of the day bed's
  front; `chair-desk` (`painted_wooden_chair_02`) faces it 0.01 m off its front, 0.66 m from the window wall.
  `bookcase` (`painted_wooden_cabinet_02`) stands in the south-east corner facing west, by the desk; `wardrobe-2`,
  1.2 m, in the south-west corner facing east; `rug-bed-2`, 1.2 x 2.0 m in `rug-wool`, on the open floor between them.
- **Bathroom.** `bath` (1.7 x 0.75 m) along the north wall, 0.02 m off it and the west wall; `wc` on the west wall,
  midway between the bath and the basin (0.58 m to each); `basin` on the street wall centred under `w-f2`, its top
  (0.85 m) under the 1.3 m sill, its cabinet in `oak-planks`. Sanitary ware in `ceramic-white` (procedural `#F2F0EB`,
  roughness 0.15).
- **The rules, measured** by a scratch script on the built scene (2 cm grid; swings from the plan's door marks;
  placements as their measured boxes, the desk at its scale; fixtures by `fixtureFootprint`). No door's swing holds
  anything; the nearest are the bed 0.09 m beyond `d-bed1`'s arc and the bath 0.19 m beyond `d-bath`'s. Each bed's
  open sides hold nothing standing within 0.6 m (Bedroom 1's west strip is 0.77 m wide, its east 0.92 m; the day bed's
  front strip is clear across its length). From inside each doorway to every place a person goes (each side of the bed,
  the foot, the wardrobe fronts, the windows, the desk chair, the bookcase, the WC, the basin, the bath) the widest way is
  at least 0.92 m, except the 0.80 m bedside strip and the bathroom, where the door's own 0.8 m opening is the limit.
  Nothing taller than a sill stands within 0.6 m of a window across its width. The day bed's box reaches 3.5 cm into
  `w-e1`'s width at 0.22 m from the wall, but that part is the front of its east arm, which tops out at 0.69 m, under
  the 0.95 m sill. Every piece against a wall sits 0.02 m off it. `packages/physics/test/world.test.ts` jumps a walker
  at [3, 0, -22] in Bedroom 2; the nearest collider is `wardrobe-2`'s corner, 0.68 m away, and the file passes.
- **The budget.** Three new models, not four: `painted_wooden_nightstand` 470 triangles, `vintage_day_bed` 2,715,
  `small_wooden_table_01` 3,410 (a scale does not add triangles), 6,595 in all, each placed once. Two new textured
  materials (`floor_tiles_08`, `Carpet016`) and three procedural (`linen-white`, `wardrobe-white`, `ceramic-white`). With
  task 21 the house holds thirteen new models. The subject's count in the viewport went from 84,039 to 105,600
  triangles: the 6,595 new, five plates (10,560), the reused chair (1,246) and dresser (966), the fixtures (2,184: bed
  964, wardrobes 48 each, rugs 12 each, bath 140, WC 524, basin 436) and the three floor faces (10).

  | Room | Placements (new models) | Fixtures | Materials |
  |---|---|---|---|
  | Bedroom 1 | 4 (nightstand; plate x3) | bed, wardrobe, rug | `oak-planks`, `linen-white`, `wardrobe-white`, `rug-wool` |
  | Bedroom 2 | 6 (day bed, desk; plate x2, chair, dresser) | wardrobe, rug | `oak-planks`, `wardrobe-white`, `rug-wool` |
  | Bathroom | none | bath, WC, basin | `bath-tiles`, `ceramic-white`, `oak-planks` |
- **`renderer.info` on Greenhollow** (dev app, read through three's `__THREE_DEVTOOLS__` hook after visiting every shot
  camera in the same order before and after): `memory` 91 geometries and 83 textures before, 114 and 99 after;
  `render.triangles` 167,322 before and 210,410 after at the Overview shot, 151,012 and 194,100 at "Night rooms from
  above". The rendered count rises by about twice the subject's (43,088 against 21,561), the shadow pass again. The
  texture delta, +16, is three maps for each new model and the two new materials' maps.
- **The web build ships 37.9 MB** for the three scenes (models 19.3 MB, impostors 3.8 MB, maps 14.8 MB at 1k from 158.0
  MB at 2k), from 33.2 MB after task 21. The download script now fetches 371.9 MB across 38 assets, from 320.6 MB across
  33.
- **Tests.** None pinned the night rooms; every test that reads Greenhollow passes unchanged.
- **Shots** in [verify/2026-12-02-night-rooms](../../verify/2026-12-02-night-rooms/), before and after, 1280x800 light,
  No roofs, the sun at 12:30 on Greenhollow's date, from a served copy of the scene with the extra cameras: the night
  rooms from above, Bedroom 1 toward the bed and from its door, Bedroom 2 toward the day bed and toward the street, the
  bathroom from its door; after only, the plates over the bed and over the day bed. At 390x844 dark the 3D view still
  measures 0 px wide, so its two frames show only the chrome; a shot can't be picked there, so they show the View alone.
- **Seen in the shots, not this brief's:** a `roses-west` shrub grows inside Bedroom 1 at (-4.05, -20.90), in front of
  `w-f1`, and a second stands in the street wall at (-3.30, -20.00). The scatter's area runs to z -21, past the house's
  front at -20, and excludes only the paving. Filed as a todo ([the-front-roses-grow-into-bedroom-1](../../todos/the-front-roses-grow-into-bedroom-1.md));
  its proxy cone (about 1.1 m tall, 0.26 m in radius) leaves 0.82 m between itself and the bed's foot, and it stands
  0.49 m from the street wall in front of `w-f1`, which the window rule would refuse for furniture.
- **Deviations.**
  - *One nightstand.* The brief puts one on each side of the bed. `d-bed1`'s swing covers the floor at the head of the
    bed's east side: a nightstand there needs its corner west of x -2.84 against the breast, which pushes the bed to
    0.38 m from the west wall, and none fits in the nook east of the breast. Further down that side it would narrow the
    way from the door round the bed to 0.4 m, where the brief wants nothing a sleepy walk would hit.
  - *Wardrobe 1 is 0.9 m wide, not 1.8.* At 1.8 m from the street wall it ends at the bed's foot line with 0.30 m between
    its front corner and the bed's: the only way from the door to the foot of the bed, the street window and the bed's
    west side. The longest wardrobe on that wall that keeps a 0.9 m way is about 0.95 m.
  - *Three carved plates over the headboard instead of `hanging_picture_frame_02`.* The frame went through `npm run
    assets` and was placed, but its glass pane is a `BLEND` material whose colour map has no alpha, mapped onto a
    near-black patch (17, 17, 17) of the frame's texture, so in this renderer it draws as a black panel over the
    painting. No placement can hide it, and `packages/*` and `apps/*` are closed to this brief. The style line allows "a
    carved plate or a picture"; the plates are task 21's model. The frame left the scene, `verified.json` and the
    download script. The owner is asked on the board whether the free slot should take `fancy_picture_frame_01` (no
    glass, a gilt frame around a landscape, 938 triangles), the laundry basket, or nothing. Todo:
    [blended-glass-with-no-alpha-draws-opaque](../../todos/blended-glass-with-no-alpha-draws-opaque.md).
  - *No `wicker_basket_02`.* The budget takes it only if one of the four named models falls through `npm run assets`,
    and all four resolved.
  - *The desk is scaled 1.43.* `small_wooden_table_01` stands 0.533 m high and `painted_wooden_chair_02`'s seat is at
    0.55 to 0.59 m, so at its own size the seat would stand above the desk. Scaled, it is 1.31 x 0.63 x 0.76 m.
  - *The desk sits south of the window's middle.* Centred on `w-e1` it would stand within 0.6 m of the day bed's front;
    it starts 0.02 m south of that strip and runs 0.37 m past the window's south jamb.
  - `assets-src/download-heavy.sh` is left as it was, as in task 21 (`npm run assets` writes back two comments).
- **Checks.** `npm run check` exit 0 at `5ca017d` (72 test files, 1,272 tests); `npm run assets` exit 0 (39 assets, 0
  unresolved); the lint 0 errors and 0 warnings; a second `npm run scenes` changed none of the three files' hashes. Not
  seen: a path-traced render (software GL never finishes one).
