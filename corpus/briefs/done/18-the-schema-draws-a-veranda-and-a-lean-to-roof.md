# Task 18: The schema draws a veranda and a lean-to roof

**Depends on:** nothing.

**Builder:** Opus (two additive schema kinds, their geometry, lint and tests).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "The porch should be with wooden walls about half human size and woody style. Inspire
from romanian architectural style." Task 19 builds that porch on Greenhollow; this task adds the two parts the scene
document cannot say today.

What the schema can and cannot express (`packages/schema/src/document.ts`):

- **Half-height wooden walls: yes, already.** A `Wall` takes its own `height`, `thickness` and `material`, and a door
  opening with a sill of 0 as tall as the wall leaves a gap (Greenhollow's boundary wall `B-01` has its wicket and gate
  that way). Walls get colliders and openings for free.
- **Sturdy wooden posts: no.** `Run` kinds are `hedge`, `fence`, `colonnade` and `pergola`. Their posts are
  `POST_WIDTH` square, a constant 0.08 m (`packages/schema/src/derive/constants.ts`), and a colonnade stands two rows
  of them `width` apart (`packages/geometry/src/subject/runs.ts`). The carved posts of a Maramureș or Bucovina veranda
  (a "prispă") are 15 to 20 cm square, in one row, with a beam on top and curved brackets ("console") from post to beam.
- **A porch roof that leans on the house: no.** `Roof` kinds are `gable`, `hip` (throws `UnsupportedRoofError`) and
  `flat` (a 0.25 m slab, `buildRoof` in `packages/geometry/src/subject/roofs.ts`). Greenhollow's porch has a flat zinc
  roof, which reads as a modern canopy. A Romanian veranda's roof slopes down and away from the house wall.

## Decisions

All settled. None of them is open.

- **A new run kind, `veranda`.** One row of square posts along the path, each `width` square (so `width` is the post's
  section, as a hedge's `width` is its thickness), `height` to the top of the beam, posts at `spacing` bays the way the
  other kinds space them. A beam runs along the top, the post's width wide and 0.16 m deep. Each post carries a knee
  brace on each side along the run (only the inner side at a path's ends): a timber at 45° from the post, 0.55 m below
  the beam's underside, to the beam, its section half the post's width. Braces are the closest a box model gets to the
  carved console. No colliders, like the other runs.
- **A new roof kind, `shed`** (a lean-to). A rectangular footprint (bounds, as `gable` uses), `pitch` the slope, and a
  new optional field **`fall`**: the bearing the roof slopes down toward, in the plot frame `ridgeBearing` uses (0 is
  -Z, 90 is +X, clockwise). **`baseElevation` is the underside at the low eave**, the same datum as the flat roof (whose
  0.25 m slab is extruded upward from `baseElevation` in `buildRoof`). The underside rises to
  `baseElevation + span × tan(pitch)` at the high edge, the footprint's side opposite `fall`; the top surface runs
  0.25 m (measured vertically) above the underside. The geometry is the sloped top, the soffit, the two side faces and
  the two edge faces, so it reads as a roof in section.
- **Additive, so no schema bump** ([decisions-scene.md](../../wiki/decisions-scene.md), "A schema version bumps on
  meaning, not on addition"): two enum values and one optional field. Old documents parse and mean the same thing.
- **Lint.** `fall` is required on a `shed` roof and must be a multiple of 90 (error otherwise); `fall` on any other kind
  is a warning ("ignored"). A `veranda` follows `run-is-well-formed` like the others; a post section under 0.08 m or
  over 0.5 m is an error. `roof-covers-walls` finds a roof's host level by comparing `baseElevation` with each level's
  top, within 0.5 m (`packages/schema/src/lint/rules/roofs.ts`); a lean-to hangs off the wall plate at its high edge,
  so for a `shed` it compares the high edge's underside instead. Structure association and the overhang check work for
  `shed` as they do for `flat`. Building masses keep their own `roofKind` enum, without `shed`.
- **Where else the kinds appear**: the scene tree's `RUN_GLYPH` (`apps/web/src/ui/SceneTree.tsx`, a `Record` over the
  kinds, so the compiler insists) gets a glyph for `veranda`; `roofRise` returns the shed's full rise; the plan sheet
  draws neither runs nor roofs today, and still does not.
- **No scene changes here.** Task 19 uses the kinds on Greenhollow.

## Files you OWN

- `packages/schema/src/document.ts`, `packages/schema/src/lint/rules/runs.ts` and `roofs.ts`, their tests
- `packages/geometry/src/subject/runs.ts` and `roofs.ts`, `packages/geometry/test/runs.test.ts` and a shed roof test
- `apps/web/src/ui/SceneTree.tsx` (the glyph only), and any other place the compiler flags for the new kinds (a grep
  on 2026-12-02 found only the files listed here)
- `corpus/` pages for this task: the outcome, `log.md`, a paragraph in
  [decisions-scene.md](../../wiki/decisions-scene.md) and the glossary entries for veranda and shed roof in
  [glossary.md](../../wiki/glossary.md)

## Files you must NOT touch

- the scene files, `packages/drawing`, `packages/physics`.

## Steps

1. Schema: the two enum values and `fall`, with parse tests (an old document still parses unchanged).
2. Lint rules and their tests.
3. Geometry: the veranda (post count and positions on a two-segment path, beam, braces, none beyond the ends) and the
   shed roof (high and low edges at the right heights for each of the four `fall` values, normals facing out).
4. A throwaway document with a veranda and a shed roof, opened in the dev app: shots at 1280x800 (light) and 390x844
   (dark) into `corpus/verify/2026-12-02-veranda/`. The throwaway is not committed.

## Acceptance

- [ ] The new tests pass; every existing scene parses and lints as before.
- [ ] `npm run scenes` changes nothing; the plan snapshots are unchanged.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout (nothing visible changes until task 19).

## Owner decisions

- Asked 2026-12-02 (owner): a porch with half-height wooden walls, woody, Romanian in style. The veranda kind, the knee
  braces standing in for carved brackets, the lean-to roof and its `fall` field are the controller's calls.

## Outcome (2026-12-02)

Built as planned, in four commits: `544431d` (schema), `87babd9` (lint), `9feef02` (geometry), `2ce76fe` (shots). No
scene, `packages/drawing` or `packages/physics` file changed, and `packages/geometry/src/index.ts` needed no edit: the
kind dispatch lives in `buildRun` and `buildRoof`.

- **Schema.** `Run.kind` takes `veranda`; `Roof.kind` takes `shed`; `Roof.fall` is `Degrees.optional()` with no default,
  so a roof that does not declare it parses and serialises byte for byte as before. `BuildingMass.roofKind` is
  unchanged. The scene tree's `RUN_GLYPH` draws a veranda as `⊤`; it went into the schema commit, because the web
  typecheck fails without it.
- **Lint.** `run-is-well-formed`: a veranda post under 0.08 m or over 0.5 m square is an error, and the "narrower than
  its own posts, both rows" warning skips a veranda. `roof-covers-walls`: a shed with no `fall`, or a `fall` that is
  not a multiple of 90, is an error, and the rule stops there for that roof; a `fall` on another kind is a warning. A
  shed finds its host level by `baseElevation` plus span times tan(`pitch`), the span measured across the footprint's
  bounds in the direction it falls (Z for 0 and 180, X for 90 and 270); the structure and overhang checks then run as
  for a flat roof. Any multiple of 90 is accepted: -90 reads as 270 and 540 as 180. The checks stay inside the two
  existing rules, as the flat-roof pitch warning does, so `RULES` is unchanged.
- **Veranda geometry** (`packages/geometry/src/subject/runs.ts`, `verandaParts`). Posts are `width` square from the
  ground to the beam's underside (`height` - 0.16), at `round(length / spacing)` bays per segment; a segment after the
  first skips its first post, so a turning path has one post on the corner (the other runs still stand two there). The
  beam per segment is `length + width` long, so it ends flush with the end posts' outer faces. Each brace is a prism
  half the post's width square, its centre line from the post's face at 0.55 m below the beam to the beam's underside
  0.55 m out, cut vertical against the post and horizontal against the beam, so no corner pokes through either. No
  climber, even when one is declared.
- **Shed geometry** (`packages/geometry/src/subject/roofs.ts`, `buildShed`). Six quads, wound outward: the top, the
  soffit, the two side faces and the two edge faces. The low eave is at `minZ` for fall 0, `maxX` for 90, `maxZ` for
  180 and `minX` for 270. `roofRise` returns the full rise (not half, as a gable's). A shed with no `fall`, which lint
  rejects, draws as falling north (0) rather than throwing, since `generateScene` catches only `UnsupportedRoofError`
  and the app opens documents with lint errors.
- **Tests.** `packages/schema/test/document.test.ts`: the new kinds parse and round-trip, unknown kinds are refused, a
  mass refuses `shed`, and each committed scene re-serialises byte for byte. `packages/schema/test/lint.test.ts`: the
  veranda post range, the shed's fall rules, the host by the high edge, the span along the fall, and the overhang held
  as for a flat roof. `packages/geometry/test/runs.test.ts`: post positions on a two-segment path, the beams, ten braces
  on six posts (1, 2, 2, 2, 2, 1), each brace at 45° from 0.55 m below the beam, nothing past the end posts.
  `packages/geometry/test/shed-roof.test.ts`: edge heights and the top's tilt for each of the four falls, outward
  normals, -90 and 450, a pitch of 0, no `fall`, and the names in a generated scene.
- **Shots** in [verify/2026-12-02-veranda](../../verify/2026-12-02-veranda/). The throwaway document (a house under a
  gable, a porch lean-to falling south at 10° over a veranda of 0.18 m posts, a woodshed lean-to falling east at 15°
  over a second veranda) lived in the session scratchpad and was not committed. The dev app has no URL parameter, file
  picker or drop for a document, so the test browser answered the request for the bundled `greenhollow.scene.json`
  module with the throwaway; no repo file changed. At 1280x800 light: the porch three-quarter, the west side (the porch
  roof high at the house wall, low at the posts) and the woodshed from the south (high at the gable end, low to the
  east). At 390x844 dark the tree lists both runs with `⊤`, and the 3D view is 0 px wide, the known layout fault.
- **Checks.** `npm run check` exits 0 (69 test files, 1043 tests, including `plan-unchanged` and the physics world
  test). `npm run scenes` left the tree clean. `npm run solstice -- lint` reports 0 errors and 0 warnings on each of the
  three scenes and on the throwaway. Not seen: a path-traced render (software GL never finishes one).
- **Corpus.** A section in [decisions-scene.md](../../wiki/decisions-scene.md) and the Veranda and Shed roof entries in
  [glossary.md](../../wiki/glossary.md) (and Run's list of kinds). decisions-scene.md was at the lint's 200 lines, so
  its impostor atlas section moved to [decisions-geometry.md](../../wiki/decisions-geometry.md).
- **For task 19.** The numbers in its Decisions hold with this code: footprint x -9.9 to -5.65, `fall: 270`, pitch 9°,
  `baseElevation` 2.10 puts the underside at 2.16 m over posts at x = -9.5 and 2.77 m at the house wall, 0.23 m from
  the level's 3.0 m top. A veranda along x = -9.5 from z -23 to -31 at 2.0 m bays stands five posts, braced inward
  only at its two ends. A brace's foot is `height` - 0.71 - 0.35 × `width` (0.77 m below the top for 0.16 m posts), so
  a veranda lower than about 0.8 m would put its braces into the ground; lint does not check that.
