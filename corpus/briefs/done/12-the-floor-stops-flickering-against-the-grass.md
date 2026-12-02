# Task 12: The floor stops flickering against the grass

**Depends on:** nothing.

**Builder:** Opus (a diagnose-style fix in the geometry package, checked on all three scenes).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so). Follow the `diagnose` skill: the
deterministic check comes first, then the fix, and the check stays as the regression test.

## Context

On 2026-12-02 the owner wrote: "when moving the camera on solstice, sometimes the floor glitches. Depending on camera
angle it light get some strips of grass and others of floor."

That is z-fighting between two coplanar surfaces, and the code shows which two:

- The terrain is one `PlaneGeometry` at y = 0 (`packages/geometry/src/index.ts`, the `includeTerrain` block, named
  `terrain`).
- Every slab is extruded from `level.elevation - slab.thickness` up to `level.elevation`
  (`extrudePolygon(slab.polygon, level.elevation - slab.thickness, slab.thickness)` in the same file). All three scenes
  put their ground level at `elevation: 0`, so the top of every ground-floor slab lies exactly in the terrain's plane:
  Greenhollow's house, porch, garage, greenhouse and pond (`scenes/src/greenhollow.ts`), Elmsgate's `slab-house`,
  `slab-forecourt` and `slab-terrace`, and Villa Carpathia's `slab-ground`. Elmsgate's `slab-first` (top at 3 m) is
  the one slab clear of the ground.
- Paving does not fight: it runs from 0 to its thickness (0.04 m by default, `buildPaving`), so its top is 4 cm up.
  Roads sit at 0.02 m (`buildRoad`).

Depth precision is not the cause. The camera is `PerspectiveCamera(50, 1, 0.1, 2000)` (`SandboxEngine.ts`); with a
24-bit depth buffer that resolves about 0.25 mm at 20 m and about 1.5 mm at 50 m, so a gap of a few millimetres would
already draw cleanly. Coplanar surfaces fight at any precision. The path tracer has the same problem in a different
form: a ray hitting two coincident faces picks either one, so a render's floor would speckle.

## Decisions

All settled. None of them is open.

- **The fix is in the generator: the terrain is cut under every slab that reaches the ground.** The terrain becomes a
  `ShapeGeometry` of the site rectangle with a hole for each slab whose vertical span contains y = 0 (bottom at or below
  0 and top at or above 0, with a 1 mm tolerance). A slab wholly above the ground keeps grass under it, since its
  underside and its shadow are seen; a slab wholly below keeps the ground over it. This fixes the viewport and the path
  tracer at once, for every scene and for slabs drawn later with the Floor tool, and the document does not change.
- **Rejected: lifting slabs or the level.** `level.elevation` is the floor's top by definition; moving slabs would change
  what an existing field means, which is a schema bump under [decisions-scene.md](../../wiki/decisions-scene.md).
- **Rejected: `polygonOffset` on the terrain material.** It fixes WebGL only (the tracer ignores it), and the terrain's
  material is shared: proxy placements and scatter resolve the same `doc.site.terrain.material`.
- **Rejected: a logarithmic depth buffer or a tighter near plane.** They improve precision, which is not what fails, and
  the near plane of 0.1 m is what the first-person camera of task 13 needs indoors.
- **Mind the sign.** A `Shape` is drawn in x and y; rotating it onto the ground the way the plane is rotated today
  (`rotateX(-Math.PI / 2)`) sends y to -z, so the outline and the holes are built from (x, -z).
- **Overlapping holes are merged first** (two touching slabs, a slab inside another), so the shape triangulates.
  Greenhollow exercises it: its house and porch slabs share an edge along x = -5.5.
  Holes are clipped to the terrain rectangle. A slab polygon that cannot be cut (self-intersecting) is left uncut with
  one `console.warn`, the way an unsupported roof is reported today.
- **UVs.** The ground keeps the box projection `attach` already applies to textured materials, so the grass texture
  scale does not change.
- **Colliders do not change.** Physics has its own terrain box (`packages/physics/src/colliders.ts`).

## Files you OWN

- `packages/geometry/src/index.ts` (the terrain block) and, if it helps, a new `packages/geometry/src/context/terrain.ts`
- a new test in `packages/geometry/test/` (the regression check below)
- `corpus/` pages for this task: the outcome, `log.md`, a paragraph in
  [decisions-geometry.md](../../wiki/decisions-geometry.md)

## Files you must NOT touch

- `scenes/` (the documents stay as they are), `packages/schema`, `packages/physics`, `apps/web` (nothing there needs to
  change).

## Steps

1. **The check first.** A Node test that generates each of the three bundled scenes and, for a grid of points inside
   every ground slab's polygon (inset 5 cm from its edges), casts a ray straight down from 10 m with three's
   `Raycaster` against the generated root. It fails when the terrain is hit within 1 mm of the slab's top. Run it on
   today's code and record that it fails on every scene (the expected red). Elmsgate's `slab-first` is not tested
   this way: the grass under it stays, and a third assertion checks that it does.
2. Cut the terrain as decided. Add a second assertion: the terrain's area equals the site rectangle minus the union of
   the cut slabs, within 0.01 m², so the grass is not cut where it should stay (Greenhollow's lawn, the plot outside
   the house).
3. Run the check again: green on all three scenes.
4. Look at it once in the dev app: Greenhollow in Current and No roofs, the camera swept low across the house floor, the
   porch and the pond. Before and after shots at 1280x800 (light) and 390x844 (dark) into
   `corpus/verify/2026-12-02-floor/`.

## Acceptance

- [ ] The new test fails on the code before the fix and passes after it, on all three scenes.
- [ ] The terrain-area assertion passes.
- [ ] `npm run scenes` changes nothing in `scenes/`; `packages/drawing/test/plan-unchanged.test.ts` passes untouched.
- [ ] In the dev app the floor of Greenhollow's house, porch, garage, greenhouse and pond no longer shows grass strips
      at any angle; the shots are in the verify folder.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): the floor shows strips of grass depending on the camera angle. The cause, the cut terrain
  and the rejected fixes are the controller's calls, made from the code.

## Outcome

Built 2026-12-02. `packages/geometry/src/context/terrain.ts` holds `groundSlabs` (the slabs whose span contains y = 0,
1 mm tolerance) and `buildTerrain`, which `generateScene` now calls for the mesh named `terrain`. The terrain is a
`ShapeGeometry` of the site with a hole for each of those slabs. Edges are split where they cross or touch, kept where
ground lies on one side only, and chained into outlines; one pass merges touching and overlapping slabs (Greenhollow's
house and porch along x = -5.5), clips them to the site and keeps the grass in a courtyard closed in by slabs. Points
snap to 1 µm first, because Elmsgate's `slab-house` and `slab-forecourt` meet at -1.4000000000000004 and -1.4. A slab
whose outline crosses itself stays uncut with one `console.warn`. The call is in
[decisions-geometry.md](../../wiki/decisions-geometry.md), "The terrain is cut under every slab that reaches the ground".

- **Commits:** 4bd8810 "Cut the terrain under every slab that reaches the ground", then the closeout commit.
- **Checks run:** `packages/geometry/test/terrain.test.ts` on the code before the fix: 10 of 14 failed. The ray check
  failed on every scene (Greenhollow 4260 of 4260 probes, Elmsgate 1475 of 1475, Villa Carpathia 925 of 925 hit the
  terrain at a slab's top), and the area check was off by 273.34, 94.90 and 61.44 m². After the fix: 14 of 14 passed.
  `npm run scenes` left `scenes/` unchanged; `plan-unchanged.test.ts` 4 passed untouched; `npm run check` exits 0 (all
  twelve steps, 853 tests) at 4bd8810. The closeout commit changes only `corpus/`, and `npm run lint:corpus` passed after
  it.
- **Checks skipped:** no path-traced render. [running-on-a-gpu.md](../../wiki/running-on-a-gpu.md) records that a
  software GL does not finish one, so the tracer side rests on the geometry: the ray test shows no terrain face under
  any ground slab.
- **Owner steps:** `node cli.ts solstice deploy` from the vps-deploy checkout. The API does not use the geometry
  package, so the web client is all that changes.

The shots are in [verify/2026-12-02-floor](../../verify/2026-12-02-floor/): headless Chromium on SwiftShader, the dev
server, Greenhollow with the solar clock at 12:30 so the floors are lit. What they show:

- **Pond, Current, camera 1.6 m up:** before, the pond is gone and grass covers it at that grazing angle (a higher camera
  showed it); after, the water shows.
- **House floor, No roofs:** before, the rooms' floors carry the grass texture; after, they show the concrete.
- **Garage, No roofs:** after only, a clean concrete floor.
- **Porch:** no change in either pair, because `pave-porch` covers `slab-porch` 4 cm up, so the porch floor seen is
  paving, which never fought.
- **Greenhouse:** its floor is not visible through the glass in the viewport.

So "no grass strips at any angle" rests on the ray test, which covers all five Greenhollow slabs and every ground slab
in the other two scenes. The shots are fixed framings on a software renderer. Two shots at 390x844 (dark), one before
and one after, show the app with its viewport 0 px wide: the layout has no phone width, so no floor shows at that size.
That is outside this brief (`apps/web` was not to be touched) and is recorded under Open in [status.md](../../wiki/status.md).

The third assertion checks `slab-first` on a copy of Elmsgate with the ground level's slabs taken out. In the scene
itself `slab-first` lies wholly over `slab-house`, so the grass under it is cut by `slab-house`, correctly, and could
not show that a raised slab cuts nothing. The brief says the terrain becomes a `ShapeGeometry`; with nothing to cut it
stays the old `PlaneGeometry`, and if an outline ever failed to close it falls back to the uncut plane with a warning.
The cut terrain's UVs are set to the plane's (0 to 1 across the site), so an untextured ground reads the same as
before. Textured ground still gets `attach`'s box projection.
