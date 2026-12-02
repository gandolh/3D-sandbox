# Task 16: Greenhollow gets a clear entrance and five good rooms

**Depends on:** nothing (12 first gives cleaner shots of the floors).

**Builder:** Sonnet (the plan below is settled to the centimetre; this is transcription, checks and tests).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "Something architectural is bad on the bulding. There is a wall in the middle of the
entrance." and "the compartments looks kind of bad as spacing. Create 2 rooms, one big living room, bathroom and
kitchen." Asked to confirm, the owner gave the programme as **one big living room, two bedrooms, a kitchen and a
bathroom**.

The building is Greenhollow (`scenes/src/greenhollow.ts`): it is the default scene (`DEFAULT_SCENE_ID` in
`apps/web/src/scenes.ts`) and the only one with a porch, which the owner also mentions. What the code shows:

- **The wall in the entrance is `P-hall-e`.** The front door `d-front` is cut in `W-01` (the street wall, x from -5.5
  to 5.5 at z = -20) at offset 6.1 with a width of 1.2, so it spans x 0.6 to 1.8 and is centred on x = 1.2, the axis of
  the pergola, the brick court and the "Approach from the gate" shot. The hall's east partition `P-hall-e` stands on
  x = 1.2 and starts at z = -20.3, 15 cm inside the wall, so anyone at the door looks at the edge of a wall splitting
  the doorway in two. The hall (x -0.6 to 1.2) was meant to be centred on the door and is not.
- **Most partitions stop 15 cm short of the outer walls.** The outer walls are 0.3 m thick on their centrelines, so
  their inside faces are at x = ±5.35, z = -20.15 and z = -31.85; `P-bed-1-2`, `P-wet`, `P-larder`, `P-day-w`,
  `P-day-e` end at x = ±5.2 and the hall partitions at z = -20.3, which leaves slots of daylight at the ends.
- **The rooms are badly proportioned:** a 1.8 m by 7.4 m corridor hall, a larder 1.2 m deep, a bathroom 1.9 m deep, a
  living room of 31.6 m² squeezed into the garden band, and three bedrooms for a house the owner wants with two.

Today's rooms (from `npm run solstice -- plan scenes/greenhollow.scene.json`): Hall 12.1, Bedroom 1 17.3, Bedroom 2
15.9, Kitchen 16.7, Bathroom 7.3, Larder 4.4, Bedroom 3 14.4, Living Room 31.6 m².

## Decisions

All settled. None of them is open.

- **The new plan** (centrelines; partitions 0.12 m thick and 3.0 m high in plaster-lime; rooms inset to the wall faces
  as today). Checked before filing: written into a copy of the scene file, it lints with 0 errors and 0 warnings.

  | Room | Where | Area |
  |---|---|---|
  | Hall (`hall`) | L-shaped: x 0.26 to 2.0 from the front wall to z -24.34, plus x -1.94 to 0.26 from z -23.06 to -24.34 | 10.1 m² |
  | Bathroom (`bath`) | x -1.94 to 0.14, z -20.15 to -22.94 | 5.8 m² |
  | Bedroom 1 (`bed`) | x -5.35 to -2.06, z -20.15 to -24.34, notched round the chimney | 13.4 m² |
  | Bedroom 2 (`bed`) | x 2.12 to 5.35, z -20.15 to -24.34 | 13.5 m² |
  | Living Room (`living`) | x -5.35 to 2.0, z -24.46 to -31.85, notched round the chimney | 53.9 m² |
  | Kitchen (`kitchen`) | x 2.12 to 5.35, z -24.46 to -31.85 | 23.9 m² |

  | Wall | From → to | Openings (offset from the start, width, height) |
  |---|---|---|
  | `P-band` | (-5.35, -24.4) → (5.35, -24.4) | `d-living` 5.95, 1.2, 2.3 (x 0.6 to 1.8) |
  | `P-east` | (2.06, -20.15) → (2.06, -31.85) | `d-bed2` 2.75, 0.9, 2.1; `d-kitchen` 6.35, 1.4, 2.3 |
  | `P-bath-w` | (-2.0, -20.15) → (-2.0, -24.4) | `d-bed1` 3.05, 0.9, 2.1 (opens off the hall's short leg) |
  | `P-bath-e` | (0.2, -20.15) → (0.2, -23.0) | `d-bath` 1.15, 0.8, 2.1 |
  | `P-bath-n` | (-2.0, -23.0) → (0.2, -23.0) | none |
  | `P-chimney` | (-4.4, -24.4) → (-3.0, -24.4), 0.7 thick, 8.4 high | none; the hearth faces the living room |

  Outer walls: `w-f2` becomes the bathroom's window (offset 3.95, width 0.9, height 0.9, sill 1.3); `w-e2` becomes the
  kitchen's window over the worktop (offset 5.0, width 1.4, height 1.0, sill 1.1). Every other opening stays. All the
  old partitions, `r-larder` and `r-bed-3` go.

- **Why this plan.** The front door stays on the pergola axis and now opens into the middle of a hall 1.74 m wide; the
  same axis runs through `d-living` and across the living room to the garden window `w-g2`, so you arrive looking at
  the garden. The night side (two bedrooms and the bathroom) sits along the street front, off the hall, and nobody
  crosses the living room to reach a bed or the bathroom. The day side (living room and kitchen-diner) takes the garden
  front, the porch door and the garden door. The bathroom keeps a window. The hearth moves onto the band wall between
  Bedroom 1 and the living room, 0.94 m clear of Bedroom 1's door swing.
- **Controller's call (owner may overrule): a small hall stays.** The front door is on the street side and the living
  room belongs on the garden side with the porch, so without a hall the bedrooms and the bathroom would open off the
  living room. The hall doubles as the bedrooms' lobby, so there is no corridor.
- **Partitions meet the outer walls at their inside faces**, closing today's 15 cm slots, and do not run into the outer
  walls: the plan sheet draws a partition that ends inside a wall as a stub across the poché. Inside the house,
  partitions meet on centrelines, as today's hall partitions do. The browser's Room tool builds faces from walls that
  meet on centrelines, so it treats these partitions as free-ended, as it treats today's; the rooms are written in the
  scene source.
- **A plan-sheet fix rides along:** `planSvg` places a room's label at its bounding-box centre
  (`packages/drawing/src/plan.ts`), which for the L-shaped hall falls inside the bathroom. A label whose bounding-box
  centre lies outside its own room moves to the room's pole of inaccessibility; a label whose centre is inside stays
  where it is, so the Elmsgate and Villa Carpathia sheets stay byte-identical.
- **The three hearth placements stay where they are** (they are inside the new living room); task 21 furnishes the room.
- **This is a deliberate scene change.** `npm run scenes` rewrites `scenes/greenhollow.scene.json` once and then
  changes nothing; the Greenhollow plan snapshot is updated on purpose.

## Files you OWN

- `scenes/src/greenhollow.ts` and the generated `scenes/greenhollow.scene.json`
- `packages/drawing/src/plan.ts` (the label rule only) and
  `packages/drawing/test/__snapshots__/plan-greenhollow-ground.svg`
- tests that pin today's Greenhollow rooms: `packages/geometry/test/geometry.test.ts` ("gives every room its own door off
  the hall" lists the door ids; the new set is `d-bath`, `d-bed1`, `d-bed2`, `d-kitchen`, `d-living`), and any other the
  gate turns up
- `corpus/` pages for this task: the outcome, `log.md`, `corpus/verify/2026-12-02-plan/`

## Files you must NOT touch

- the other two scenes and their snapshots, `packages/schema`, `packages/geometry/src`, `apps/web`.

## Steps

1. Shots before: the plan sheet (`npm run solstice -- plan scenes/greenhollow.scene.json`), the dev app's plan view,
   No roofs from above, and the "Approach from the gate" shot framed, at 1280x800 (light) and 390x844 (dark).
2. Write the plan into `scenes/src/greenhollow.ts` with the existing helpers (`partition`, `room`, `withOpenings`),
   keeping its constants style. `npm run scenes`, then `npm run solstice -- lint scenes/greenhollow.scene.json`: 0
   errors, 0 warnings.
3. The label rule and its test (an L-shaped room's label lands inside it).
4. Update the pinned tests and the Greenhollow snapshot (`npx vitest run packages/drawing/test/plan-unchanged.test.ts
   -u`), and check the diff touches only Greenhollow's file.
5. Shots after, the same four, into `corpus/verify/2026-12-02-plan/`. In the approach shot the doorway is clear.

## Acceptance

- [ ] The lint reports 0 errors and 0 warnings; the plan sheet shows the six rooms with the areas in the table (±0.1 m²)
      and every label inside its own room.
- [ ] No partition in the house ends short of an outer wall's inside face, and none stands in a door opening.
- [ ] `npm run scenes` run a second time changes nothing; the Elmsgate and Villa Carpathia snapshots are unchanged.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after plan sheets in the verify folder.
- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): the wall in the entrance, the spacing of the rooms, and (answered the same day) one big
  living room, two bedrooms, a kitchen and a bathroom. Keeping a small hall is the controller's call; the layout, the
  window changes and the label rule are the controller's calls, made from the plan.

## Outcome (2026-12-02)

Built as planned, no number changed: lint 0 errors and 0 warnings, areas 10.1 / 5.8 / 13.4 / 13.5 / 53.9 / 23.9 m². Room ids in
the scene are `r-hall`, `r-bath`, `r-bed-1`, `r-bed-2`, `r-living`, `r-kitchen`. The label rule is `labelPoint` in
`packages/drawing/src/plan.ts`. Pinned test updated: the door list in `packages/geometry/test/geometry.test.ts` (title
now "gives every room its own door"); the physics front-door walk needed no change. Shots in
`corpus/verify/2026-12-02-plan/`: the "before" approach and plan shots were taken at 17:20, the "after" ones at 12:30;
no 390 px shot of the 3D view or the plan view is possible (the viewport is 0 px wide there), so at 390 only the
"No roofs from above" and approach frames exist, and they show the empty strip. Found, not fixed: the web editor's own
plan labels (`apps/web`) still centre "HALL" on its bounding box, over the bathroom.
