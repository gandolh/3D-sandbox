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
