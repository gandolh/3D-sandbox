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

## Outcome (2026-12-03)

Built in one session: `032299e` (the furnishing, the asset list and three pinned tests) and `a87ad2a` (the shots).
Steps 2 and 3 share a commit: `npm run assets` reads the built scene, so the asset list and the scene only agree
together.

- **Floors.** The living room and the hall take `oak-planks` (Poly Haven `oak_wood_planks`, 1.2 m tile); the kitchen
  takes `kitchen-tiles` (`brown_floor_tiles`, 1.7 m tile, about 24 cm squares). The oak image's boards run across its
  width, so with no turn they would run east to west. `oak-planks` takes `textureRotation: 90` and the boards run north
  to south in both rooms: the hall is 1.74 m by 4.19 m, long in z; the living room is 7.35 by 7.39 m, square to 4 cm, so
  the boards follow its main light (the garden windows and door on the north wall) and the way in from the hall door,
  both north-south. The kitchen worktop is the same material (no new maps); its run lies along z, so its grain runs
  along the run too. One material id serves all three.
- **Living room**, three zones. *By the hearth:* `stove-hearth`, the round `scandinavian_masonry_heater`, its back 2 cm
  off the chimney breast and facing north. Its bounding box takes in a base plate in front and a pipe and a rod at the
  top, so its body sits 0.11 m off the box's centre; the placement is shifted by that so the body stands on the
  chimney's axis (x -3.7). `sofa-hearth` (`painted_wooden_sofa`) faces it from 2.8 m away across `rug-hearth`, 2.4 x 1.6
  m in a woven wool, with `table-low` (`WoodenTable_01`, 1.8 m long) on the rug at y 0.02, 0.81 m from the stove's base
  plate and 0.37 m from the sofa. `rocker-hearth` (`Rockingchair_01`) stands at the rug's east end, turned -45 to face
  the stove. *Dining:* `table-dining` (`dining_table`, the gingham cloth) runs north-south 1.3 m in front of `w-g2`, its
  south end two steps from `d-kitchen`, with six `painted_wooden_chair_02`: two a side and one at each end. *On the
  walls:* `dresser` (`painted_wooden_cabinet_02`, the blidar) against the wall between the chimney breast and the hall
  door, 2 cm off it, facing north across the room. The open floor between `d-porch` and `d-garden`, behind the sofa, is
  the room's crossing and stays empty.
- **The plates lie on the dresser's counter**, not on the wall. `carved_wooden_plate` is modelled flat (0.27 x 0.27 x
  0.04 m) and a placement turns about y only, so it cannot hang one at 1.6 m above the sofa or the dresser without a
  schema change, which this brief does not own. The three plates lie side by side on the counter in front of the
  dresser's open shelves, at y 1.182 (the counter's top measured from the model, 1.172 m), turned 20, -10 and 35
  degrees. Asked on the board whether a placement should get a tilt field before task 22, which puts two plates over the
  day bed.
- **Hall:** `bench-hall` (`painted_wooden_bench`) against the east wall between the front door's swing and Bedroom 2's
  door, 2 cm off it, facing west; `rug-hall`, a runner 0.75 x 2.6 m down the hall's west side, clear of both swings
  (0.07 m beyond the front door's arc, 0.05 m beyond Bedroom 2's).
- **Kitchen**, one run along the east wall from the south: `k-fridge`, a tall unit 0.52 m wide (the wall face at -24.46
  and `w-e2`'s edge at -25.0 leave 0.54 m); `k-base-window`, 1.8 m of base units under `w-e2`; `cooker`
  (`electric_stove`) in a 0.52 m gap; `k-base-end`, 1.2 m more, ending at z -28.52; `k-wall`, 2.07 m of wall units from
  5 cm past `w-e2` to the run's end, underside 1.46 m. Fronts in `kitchen-sage` (procedural `#7D8F86`), worktops in
  `oak-planks`. `table-breakfast` (`wooden_table_02`, 0.80 m high, under `w-e3`'s 0.85 m sill) stands end-on against the
  east wall under `w-e3`, with two `painted_wooden_chair_02` facing each other at its open end. In front of the run 2.56
  m stay clear to the west wall; the breakfast set starts 0.33 m north of the run's end.
- **The rug textile is ambientCG `Fabric085`**, not `floral_jacquard`. At room scale the jacquard read as a flat
  charcoal sheet, and a textured material draws its map in white (`packages/geometry/src/materials.ts:23`), so its
  `baseColor` cannot tint it toward the brief's deep red. `Fabric085` reads as a brick-red wool. `floral_jacquard` went
  through `npm run assets` once and was taken out again; neither `verified.json` nor the download script names it.
- **The placement rules, measured** by a scratch script on the built scene (2 cm grid; door swings from the plan's own
  door marks, `openingMark`; placements as their measured boxes, fixtures by `fixtureFootprint`). Every route between
  doors in the three rooms passes a 0.9 m disc: the narrowest are 1.20 m in the hall (the front door's own width, and
  the hall beside the bench) and 1.58 m in the living room. No door's swing holds anything, rugs included. Nothing
  taller than a window's sill stands within 0.6 m of its wall face across its width; that is how this build reads "in
  front of a window" (the nearest: the north dining chair 0.76 m from `w-g2`, the south breakfast chair 0.64 m from
  `w-e3`). Every piece against a wall sits 2 cm off it. The lint reports 0 errors and 0 warnings, so every fixture is
  inside its room.
- **The budget.** Ten new models, the ten the brief names; three new textured materials (`oak_wood_planks`,
  `brown_floor_tiles`, `Fabric085`) and one procedural (`kitchen-sage`). Triangles, measured from the glTF files (they
  match Poly Haven's polycounts): heater 9,350, sofa 5,826, rocking chair 11,866, low table 952, dining table 1,048,
  chair 1,246, dresser 966, plate 2,112, cooker 13,914, breakfast table 196; one of each 47,476, as placed 60,422.

  | Room | Placements (new models) | Fixtures | Triangles | Materials |
  |---|---|---|---|---|
  | Living room | 15 (8: heater, sofa, rocker, low table, dining table, chair x6, dresser, plate x3) | rug | 43,838 | `oak-planks`, `rug-woven` |
  | Hall | 1 (none: the bench is already in the manifest) | runner | 646 | `oak-planks`, `rug-woven` |
  | Kitchen | 4 (2: cooker, breakfast table; chair x2 reused) | tall unit, 2 base runs, wall units | 16,844 | `kitchen-tiles`, `oak-planks`, `kitchen-sage` |

  The subject's own count in the viewport went from 44,367 to 84,039 triangles: the 60,422 new, the hall bench's 630,
  276 for the fixtures and floor faces, less 21,656 for the two armchairs and the coffee table, which leave
  Greenhollow.
- **`renderer.info` on Greenhollow** (dev app, read through three's `__THREE_DEVTOOLS__` hook after visiting every shot
  camera, so every texture had been drawn): `memory` 62 geometries and 49 textures before, 91 and 83 after;
  `render.triangles` 87,986 before and 167,322 after at the Overview shot, 84,564 and 163,900 at "No roofs from above".
  The rendered count rises by twice the subject's (79,336 against 39,672), consistent with the shadow pass drawing the
  furniture a second time. The baseline was read after the old `download.sh` had fetched `PavingStones137`, so the
  texture delta, +34, is this brief's: three maps for each new model (four for the cooker) and the three new materials'
  maps, less six for the armchair and the coffee table. `memory` counts textures, not bytes; at the brief's 65 MB per
  model the ten add about 650 MB in the dev viewport, which serves 2k maps, and about a quarter of that on the live site
  at 1k (an estimate from the map sizes, not a measurement).
- **The web build ships 33.2 MB** for the three scenes (models 16.6 MB, impostors 3.8 MB, maps 12.8 MB at 1k from 136.8
  MB at 2k), printed by `npm run check`'s build. The download script now fetches 320.6 MB across 33 assets, from 218.3
  MB across 20.
- **Tests that pinned Greenhollow** (under this brief's "any test that pins Greenhollow's contents"):
  `packages/schema/test/lint.test.ts` counts fifteen id kinds (fixtures are new);
  `packages/schema/test/document.test.ts` no longer expects Greenhollow to have no fixtures or floors and gains a test
  that its fixtures and floors round-trip with every size written; `apps/web/test/asset-loader.test.ts` names the sofa,
  not the armchair, as a model only Greenhollow uses. `packages/physics/test/world.test.ts` passes unchanged: its
  front-door walk runs at x 0.9, clear of the bench, and its jumps stand in Bedroom 2.
- **Shots** in [verify/2026-12-02-day-rooms](../../verify/2026-12-02-day-rooms/), before and after, 1280x800 light, No
  roofs, the sun at 12:30 on Greenhollow's date, from a served copy of the scene with the extra cameras: from above over
  the house, and at 1.6 m the hearth, the dining end, the dresser wall, the hall toward the front door, the kitchen run
  and the breakfast end; after only, the oak planks close from above and the plates on the dresser. The eye-level frames
  use No roofs because the roofed interior is too dark to read in the software-GL viewport. At 390x844 dark the 3D view
  still measures 0 px wide, so its two frames show only the chrome.
- **Deviations.** The hearth rug is 2.4 x 1.6 m, not 1.7 deep, so it clears the stove's base plate by 0.25 m and the
  sofa by 5 cm. The runner is 0.75 m wide, not 0.8, so it clears Bedroom 2's swing. The run ends at z -28.52, not about
  -29.0: `w-e3` starts at -28.6 with a 0.85 m sill, below the 0.9 m worktop. The fridge is 0.52 m wide, the gap before
  `w-e2`. The plates, above. `assets-src/download-heavy.sh` is left as it was: `npm run assets` writes back two comments
  the no-comments pass stripped from it on 2026-12-01, a drift between the generator and that file which this brief does
  not change.
- **Checks.** `npm run check` exit 0 at `a87ad2a` (71 test files, 1,243 tests); `npm run assets` exit 0 (34 assets, 0
  unresolved); the lint 0 errors and 0 warnings; a second `npm run scenes` changed none of the three files' hashes. Not
  seen: a path-traced render (software GL never finishes one).
