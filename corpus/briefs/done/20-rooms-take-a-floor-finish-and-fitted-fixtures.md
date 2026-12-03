# Task 20: Rooms take a floor finish, and kitchens and bathrooms get fitted fixtures

**Depends on:** 12 (the terrain cut; the floor finish sits on the slab it fixed).

**Builder:** Opus (an additive schema element with ten kinds, its geometry, colliders and lint).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "About the interiors, could you also internally decorate them. Act like an interior
designer." Tasks 21 and 22 furnish Greenhollow. Checked while writing them, the asset libraries cannot furnish a
kitchen or a bathroom, and the schema cannot give a room its own floor:

- **No fixtures exist CC0 site-wide.** Poly Haven's 522 models (listed from its API on 2026-12-02) have no bath, WC,
  basin, shower, kitchen unit, fridge or wardrobe, and three beds (a Gothic four-poster, a rusty metal single and a
  carved day bed). ambientCG is materials. The project uses CC0-site-wide libraries only and substitutes honestly
  ([decisions-scene.md](../../wiki/decisions-scene.md), "Honest substitution over per-asset licence hunting"), which
  rules out per-asset licences from Sketchfab or BlendSwap. Kenney and Quaternius are CC0 site-wide but low-poly and
  stylised, which would sit badly beside photoreal Poly Haven furniture in a path-traced render.
- **Every floor is the slab.** Rooms are polygons for the plan and the linter (`Room` in
  `packages/schema/src/document.ts`); the generator draws nothing for them, so every room's floor is the house slab's
  `slab-concrete`. A slab per room would sit coplanar with the house slab and fight the way the grass did (task 12).

Fitted kitchens, wardrobes and sanitary ware are architecture: they are drawn to the room, the way walls and runs are,
and the generator already builds runs from boxes (`packages/geometry/src/subject/runs.ts`).

## Decisions

All settled. None of them is open.

- **`Room.floor`**, an optional material id. The generator draws the room's polygon as one upward face 0.01 m above the
  level's elevation, named `floor:<room id>`, receiving shadows. One face and no sides, so nothing is coplanar with a
  wall face; 1 cm is far above what the depth buffer resolves at room distances. No collider: the slab's covers it, and
  1 cm is under task 14's step height.
- **`subject.fixtures`**, a new array (default empty) of `Fixture`: `id`; `kind`; `position` (x and z at the centre of
  its footprint, y at its underside); `rotationY` in degrees (0 means its front faces +Z); optional `width` (along its
  front), `depth` and `height`, each defaulting by kind; `material` (the body); optional `finish` (the second material,
  per kind below).

  | Kind | Default w × d × h (m) | Drawn as | `finish` is |
  |---|---|---|---|
  | `base-units` | 0.6 × 0.6 × 0.9 | carcass on a 0.1 m recessed plinth, fronts as 3 mm grooves every 0.6 m, worktop 0.04 m overhanging 0.02 m | the worktop |
  | `wall-units` | 0.6 × 0.35 × 0.7 | carcass with grooved fronts; `position.y` is its underside, about 1.45 | none |
  | `tall-unit` | 0.6 × 0.6 × 2.2 | a column (fridge or ovens) with two grooved fronts | none |
  | `wardrobe` | 1.2 × 0.6 × 2.3 | carcass, doors as grooves every 0.6 m or less, a plinth | none |
  | `bed` | 1.6 × 2.05 × 0.5 | base and headboard (1.0 m) in `material`, a mattress, two pillows | the duvet, turned back at the head |
  | `bath` | 1.7 × 0.75 × 0.55 | a tub with an inner basin recess 0.06 m from its rim | none |
  | `shower` | 0.9 × 0.9 × 2.0 | a 0.05 m tray and one glass panel on its open side | the glass |
  | `wc` | 0.38 × 0.65 × 0.8 | pan and cistern, rounded where a lathe or a bevel does it cheaply | none |
  | `basin` | 0.6 × 0.46 × 0.85 | a vanity cabinet with a basin top and a sunken bowl | the cabinet |
  | `rug` | 2.0 × 1.4 × 0.01 | a thin slab | none |

  Each kind stays under 2,000 triangles; they count in the subject tier's stats. Names are `fixture:<id>`.
- **Colliders:** every fixture except `rug` gets a box collider of its footprint and height in
  `packages/physics/src/colliders.ts` (`source: "fixture"`), so walking (task 14) stops at a worktop or a bed.
- **Lint:** a fixture whose footprint is not inside one of its level's rooms is a warning ("fixture-in-a-room"); a
  fixture overlapping a wall's outline is a warning; a size outside 0.01 to 6 m is an error, like the schema bounds in
  [budgets.md](../../wiki/budgets.md). A `floor` naming no material is caught by the existing reference rule.
- **Additive, so no schema bump.** Old documents parse and mean the same thing.
- **The editor's side is task 23** (pick, drag, scene tree, Inspector). Until it lands, a click on a fixture shows its
  id and the gizmo, and a drag is refused with "Nothing named … to move", which is how an unknown id behaves today.
- **The plan sheet does not draw fixtures**, as it draws no placements or runs today.
- Views and renders need nothing: No roofs, Blueprint and the path tracer treat them as ordinary meshes.

## Files you OWN

- `packages/schema/src/document.ts`, a new lint rule file beside `packages/schema/src/lint/rules/rooms.ts`, their tests
- a new `packages/geometry/src/subject/fixtures.ts`, `packages/geometry/src/index.ts` (floors and fixtures), tests
- `packages/physics/src/colliders.ts` and `packages/physics/test/colliders.test.ts`
- `corpus/` pages for this task: the outcome, `log.md`, a section in
  [decisions-scene.md](../../wiki/decisions-scene.md), glossary entries for fixture and floor finish

## Files you must NOT touch

- the scene files (tasks 21 and 22 furnish Greenhollow), `packages/drawing`, `apps/web` (task 23).

## Steps

1. Schema and parse tests (an old document parses unchanged; defaults fill by kind).
2. Geometry: the floor face and each kind, with a test per kind for its bounding box against `position`, size and
   `rotationY`, and the triangle ceiling.
3. Colliders and lint, with tests.
4. A throwaway document with one of each kind and two floor finishes, opened in the dev app: shots at 1280x800 (light)
   and 390x844 (dark) into `corpus/verify/2026-12-02-fixtures/`. The throwaway is not committed.

## Acceptance

- [ ] The new tests pass; every existing scene parses, lints and generates as before.
- [ ] `npm run scenes` changes nothing; the plan snapshots are unchanged.
- [ ] Each kind stays under 2,000 triangles.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout (nothing visible changes until task 21).

## Owner decisions

- Asked 2026-12-02 (owner): decorate the interiors like an interior designer. Drawing fixtures from the document
  instead of sourcing models, the ten kinds and the floor finish are the controller's calls, made from what the CC0
  libraries hold.

## Outcome (2026-12-03)

Built in one session: `f5953bf` (the schema and its parse tests), `ac5cd26` (the floor face and the ten kinds),
`57a0f27` (colliders and lint), `53211b5` (fronts as blocks, after the shots showed shadow acne), `6d0d1df` and
`0991913` (the shots).

- **The schema.** `Room.floor`, an optional material id. `subject.fixtures`, an optional array of `Fixture`: `id`,
  `kind`, `position` (x and z at the footprint's centre, y at the underside), `rotationY` (degrees, default 0, 0 faces
  +Z), `width`, `depth`, `height`, `material`, optional `finish`. Parsing fills each size from `FIXTURE_SIZES` by kind,
  so a scene file written after task 21 carries the sizes. A size outside 0.01 to 6 m is a schema error, "fixture size:
  0.01 to 6 m" at `subject.fixtures[i].<size>` (rule `schema` in the lint output). `Fixture` is a discriminated union on
  `kind` whose members each default their own sizes, not one object with a transform: the API serialises
  `SceneDocument` responses with Zod's encode, which a transform cannot pass. `FIXTURE_KINDS`, `FIXTURE_SIZES`,
  `FIXTURE_FINISH` (what the finish is: the worktop, the duvet, the glass, the cabinet) and the type `FixtureInput` are
  exported. Helpers in `packages/schema/src/derive/fixtures.ts`: `fixtureFootprint` (four plan corners, turned as a
  mesh is turned), `fixtureLevel` (the level whose elevation, less 5 cm, to its top holds the underside), and
  `FLOOR_FINISH` = 0.01.
- **Heights.** The slab's top is at the level's elevation; a floor finish is one upward face 0.01 m above it, so they
  are not coplanar; a model or a fixture standing in a finished room sits on the finish at y = elevation + 0.01. A rug
  at y = elevation would have its 0.01 m top coplanar with the finish.
- **The floor face.** `floor:<room id>` in the level's group, the room polygon triangulated with every face turned up,
  receiving shadows and casting none, no collider. It goes through `attach`, so through `boxProjectUv` with the
  material's `textureScale` and `textureRotation`: u = x and v = z with no turn, (z, -x) at 90 (tests "runs the floor's
  texture u along x and v along z with no rotation" and "turns the floor's texture a quarter turn with the material's
  textureRotation 90" in `packages/geometry/test/fixtures.test.ts`). Task 21 picks the oak floor's direction with it.
- **The kinds** (`packages/geometry/src/subject/fixtures.ts`, `buildFixture`). A group `fixture:<id>` under the subject
  holds `fixture:<id>:body` and, for base-units, bed, shower and basin, `fixture:<id>:finish` (in the finish, or the
  material when none is set). Each kind is drawn in a local frame and turned by `rotationY` like a placement. Every kind
  stays inside width x depth x height except the bed's headboard, which stands 1.0 m above its underside (`height` is
  the mattress top). Fronts are 3 mm grooves, a front per 0.6 m or less of width; each front is a block reaching back
  into the carcass, which shows 18 mm back in the grooves. Units and the wardrobe stand on a 0.1 m plinth set back
  0.06 m; the worktop (0.04 m) and the basin's top overhang the fronts by 0.02 m inside the declared depth; the tall
  unit's fronts split at the 0.9 m worktop line. The bed's finish covers the mattress, the duvet (turned back at the
  head) and two pillows, rounded by a bevel. The bath's basin opens 0.06 m in from its rim. The shower's glass is 8 mm
  across half its front (all but 0.6 m when wider than 1.2 m). The wc is a lathed pan, an oval lid and a rounded
  cistern at the back. The basin is a 0.16 m ceramic top holding a lathed bowl 0.14 m deep over a plain cabinet. A rug
  and a shower's glass cast no shadow.
- **Triangles** at the default size (at 6 m wide): base-units 48 (156), wall-units 24 (132), tall-unit 48 (264),
  wardrobe 48 (144), bed 964, bath 140, shower 24, wc 524, basin 436 (544), rug 12. All under 2,000 at any size up to
  6 m (tested); they count in the subject tier's stats.
- **Colliders.** Every fixture but a rug: a box of its footprint and height, `fixture:<id>`, `source: "fixture"`,
  turned like the mesh. A bed's box is its 0.5 m; the headboard rises above it. A walker stops at a worktop and a bed
  (`packages/physics/test/colliders.test.ts`).
- **Lint**, `packages/schema/src/lint/rules/fixtures.ts`, all warnings: `fixture-in-a-room` ("… is not inside any room
  on level "L1" — a fixture is fitted to a room, so its footprint stays within one"; also for a level with no rooms and
  for a fixture on no level), measured as area outside the room so an L-shaped hall holds a runner and a rug across an
  inner corner is caught; `fixture-clear-of-walls` ("… overlaps wall "W-03" by 0.14 m² in plan — a fitted fixture
  stands against a wall, not in it"), only where heights overlap, so wall units above a parapet pass;
  `fixture-finish-is-drawn` ("… has a finish, but a wc is drawn in one material — it will not be used").
  `materialReferences` yields a floor and a fixture's material and finish, so `material-resolves` catches a floor
  naming no material and a material only a floor uses is not reported unused.
- **Shots** in [verify/2026-12-02-fixtures](../../verify/2026-12-02-fixtures/), from a throwaway document (not
  committed) served in place of `greenhollow.scene.json`: one fixture of each kind, an oak plank floor (turned 90) in
  the bedroom and a terracotta tile floor in the kitchen, the bathroom left on the slab; it linted 0 errors and 0
  warnings. 1280x800 light from above, the three rooms and Blueprint; dark from above and the kitchen; two frames at
  Greenhollow's 17:20 sun (altitude 25°). The first frames showed shadow acne on the 18 mm fronts, the rug and the
  glass (three.js draws back faces into the shadow map); `53211b5` fixed it. A click on the bed shows "bed" and boxes
  the whole group; the gizmo sits at the world origin, because the group's geometry is in world coordinates, as a
  placement's is. A click on a finished floor now selects its room, and the Inspector shows the room; a drag on a room
  is refused, as before. A drag on a fixture was not exercised. No 390x844 frame: the 3D view there measures 0 px wide.
- **Deviations.** `fixtures` and `floor` are optional rather than defaulted: a default would write `"fixtures": []`
  into all three scene files, which this brief's acceptance forbids; readers take `subject.fixtures ?? []`. Files
  outside the list: `packages/schema/src/derive/{fixtures,materials,index}.ts` and `packages/schema/src/lint/index.ts`
  (the shared footprint, the reference rule, the rule list). One rule more than the brief names,
  `fixture-finish-is-drawn`, like `run-is-well-formed`'s climber warning. `Material` has no transparency, so the
  shower's glass is an opaque pane in its finish's colour (no task furnishes a shower yet).
  The brief's section for [decisions-scene.md](../../wiki/decisions-scene.md) is a new page,
  [decisions-interiors.md](../../wiki/decisions-interiors.md): decisions-scene.md was at 199 of the corpus lint's 200
  body lines, so it points there in its last line.
- **For tasks 21 to 23.** The `unique-ids` test "finds all fourteen kinds in the reference scene" becomes fifteen once
  Greenhollow has fixtures. Fixture colliders need no asset sizes, so `packages/physics/test/world.test.ts`'s walks
  through Greenhollow (in at the front door, the jump at [3, 0, -22] in Bedroom 2) meet them: rerun it. No rule checks
  a fixture against another fixture or a placement.
- **Checks.** `npm run check` exit 0 at `6d0d1df` (71 test files, 1242 tests; `npm run scenes` left the three scene
  files unchanged and the plan snapshots held); only shots and corpus files changed after it, and `bash corpus/lint.sh`
  passed on the closeout. Not seen: a path-traced render (software GL never finishes one).
