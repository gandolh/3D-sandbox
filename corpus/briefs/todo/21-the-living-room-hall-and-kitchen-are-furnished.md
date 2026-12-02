# Task 21: The living room, the hall and the kitchen are furnished

**Depends on:** 16 (the new rooms), 17 (assets on the live site, loaded per scene), 20 (floor finishes and fixtures).
14 (walk mode) should land first for the eye-level shots.

**Builder:** Opus (interior design with a budget; the room-by-room brief below is settled, the exact positions are the
builder's within its rules).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "About the interiors, could you also internally decorate them. Act like an interior
designer." Task 22 does the bedrooms and the bathroom; this task does the day side of the plan from task 16.

The rooms (task 16, Greenhollow's ground level; front is +Z, the garden −Z, the porch west):

- **Living room**, 53.9 m², x -5.35 to 2.0, z -24.46 to -31.85. The hearth (`P-chimney`, x -4.4 to -3.0) stands on its
  south wall. Porch door `d-porch` on the west wall (z -30.2 to -29.1), window `w-p1` beside it (z -26.4 to -25.2).
  Garden door `d-garden` (x -2.3 to -0.9) between the garden windows `w-g3` (x -5.0 to -2.6) and `w-g2` (x -0.6 to
  1.8, tall, sill 0.55). The hall opens in through `d-living` (x 0.6 to 1.8) on the front-door axis; the kitchen
  through `d-kitchen` on the east wall (z -26.5 to -27.9).
- **Hall**, 10.1 m², L-shaped: x 0.26 to 2.0 from the front door to z -24.34, and a short leg west to Bedroom 1's door.
- **Kitchen**, 23.9 m², x 2.12 to 5.35, z -24.46 to -31.85. Window over the worktop `w-e2` (z -25.0 to -26.4, sill
  1.1), dining-end windows `w-e3` (east, z -28.6 to -29.9) and `w-g1` (north, x 2.95 to 4.25).

Today the house holds two Gothic `ArmChair_01` and a Victorian `CoffeeTable_01` by the old hearth. Poly Haven's
painted farmhouse series (`painted_wooden_*`) is close to Romanian painted furniture; its other pieces lean Victorian,
Gothic or industrial ([assets.md](../../wiki/assets.md): "Furniture is thin").

## Decisions

All settled. None of them is open.

- **The style: a Romanian country house lived in today.** Lime-white walls (the `plaster-lime` stays), warm oak plank
  floors, clean modern shapes for what is built in (the kitchen), Romanian painted furniture and handmade things for
  what is loose: carved wooden plates on the wall, a woven rug in deep red, charcoal and ochre (the
  "scoarță" of Oltenia and Maramureș). Palette: lime white, honey oak, brick red about `#8C2F23`, charcoal, ochre, and
  the painted blue the Poly Haven pieces carry. Realistic and livable: nothing museum-like, nothing blocks a door, a
  window or a path.
- **Floors** (task 20's `Room.floor`): oak planks in the living room and the hall, Poly Haven `oak_wood_planks`;
  ceramic tiles in the kitchen, Poly Haven `brown_floor_tiles`.
- **Living room, three zones.**
  - *By the hearth:* a stove in front of the chimney breast, `scandinavian_masonry_heater` (a metal wood stove, the
    honest stand-in for a tiled "sobă"; there is no tiled stove CC0 site-wide); `painted_wooden_sofa` (a carved bench
    sofa, the closest thing to a "laviță") facing the stove across a `rug` fixture about 2.4 × 1.7 m in a woven textile;
    `Rockingchair_01` at the side; `WoodenTable_01` as the low table.
  - *Dining by the garden window:* `dining_table` (a farmhouse table with a gingham cloth) and six
    `painted_wooden_chair_02`, between `w-g2` and the kitchen opening, so the kitchen serves it in two steps.
  - *On the walls:* `painted_wooden_cabinet_02` (a painted dresser with shelves, the "blidar" a Romanian house displays
    its plates on) against a solid stretch of wall; three `carved_wooden_plate` hung at about 1.6 m above the sofa or
    the dresser.
  - The two `ArmChair_01` and `CoffeeTable_01` placements leave Greenhollow (Villa Carpathia still uses them).
- **Hall:** the `painted_wooden_bench` (already in the manifest) as the shoe bench against the east wall, south of
  Bedroom 2's door; a runner `rug` fixture about 2.6 × 0.8 m down the hall in the same textile.
- **Kitchen, a kitchen-diner in one run.** Along the east wall from the south end: a `tall-unit` (the fridge), then
  `base-units` with an oak worktop (the `oak_wood_planks` material again, so no new maps) under `w-e2`, the
  `electric_stove` model set into a gap in the run, more `base-units` to about z -29.0; `wall-units` above the run except
  over the window. Fronts are a procedural muted sage, about `#7D8F86`. At the north end by `w-e3` and `w-g1`, a
  breakfast table for two (`wooden_table_02`) with two `painted_wooden_chair_02`. Keep 1.2 m clear in front of the run.
- **The budget.** At most **10 new models** in this task, the ten named above (stove, sofa, rocking chair, low table,
  dining table, dining chair, dresser, carved plate, electric stove, breakfast table), reused as often as the design
  wants; at most **3 new textured materials** (oak floor, kitchen tiles,
  the rug textile); fixtures and the kitchen fronts are procedural. Each new model adds about three 2k maps, about
  65 MB of GPU memory in the viewport and three 1024² layers in the path tracer. The new models together stay under
  150,000 triangles (Poly Haven's polycounts: the sofa 5,826, the stove 9,350, six chairs 7,476). Record
  `renderer.info.memory` and `renderer.info.render.triangles` on Greenhollow before and after.
- **The rug textile:** Poly Haven `floral_jacquard` (a dark patterned weave) unless it reads wrong at room scale, then
  ambientCG `Fabric085` (red and orange); say which in the outcome.
- **Every slug goes through `npm run assets`**, which exits non-zero on one that does not exist; the slugs above were
  listed by the Poly Haven API on 2026-12-02.
- **Placement rules the builder keeps:** 0.9 m clear on every route between doors; nothing inside a door's swing or in
  front of a window below its sill; furniture against walls sits 2 cm off them; every fixture inside its room (task 20's
  lint warns otherwise); models sit on the floor finish (y = 0.01).

## Files you OWN

- `scenes/src/greenhollow.ts` (placements, fixtures, room floors and the new materials for these three rooms) and the
  generated `scenes/greenhollow.scene.json`
- `assets/verified.json`, `assets-src/DOWNLOADS.md` and the download scripts, as `npm run assets` regenerates them
- any test that pins Greenhollow's placements or contents, as the gate turns up (a grep on 2026-12-02 found none)
- `corpus/` pages for this task: the outcome, `log.md`, the Greenhollow table in [assets.md](../../wiki/assets.md)
  (what stands in for what)

## Files you must NOT touch

- `packages/*`, `apps/*`, the bedrooms and the bathroom (task 22), the porch (task 19), the other scenes.

## Steps

1. Shots before: No roofs from above over the house, and an eye-level view of each of the three rooms (walk mode, or
   flying at 1.6 m), at 1280x800 (light) and 390x844 (dark).
2. `npm run assets` with the new slugs, then `bash assets-src/download.sh`.
3. Floors, fixtures, placements, room by room. `npm run scenes` and `npm run solstice -- lint
   scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Walk each room against the placement rules; adjust.
5. Shots after, the same views, into `corpus/verify/2026-12-02-day-rooms/`, with the memory and triangle numbers.

## Acceptance

- [ ] The lint reports 0 errors and 0 warnings and `npm run assets` exits 0.
- [ ] The three rooms hold what the Decisions name, within the model, material and triangle budgets, and the numbers
      are in the outcome.
- [ ] Every route between doors is 0.9 m clear and no door's swing is blocked (checked in the plan view with No roofs).
- [ ] `npm run scenes` run a second time changes nothing.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the after shots.
- `bash assets-src/download.sh`, then `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): decorate the interiors like an interior designer. The style, the zones, every model and
  material, and the budgets are the controller's calls; the owner gave the room programme, not the look.
