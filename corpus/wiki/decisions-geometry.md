---
summary: Locked calls about how wall geometry is built and cached — the per-wall geometry cache and its whole-value key, mitred wall ends where walls meet (2026-11-03) — and the terrain cut under every slab that reaches the ground (2026-12-02), a material's texture turned a quarter turn in the box-projected UVs (2026-12-03) and the impostor quad that letterboxes into its atlas cell (2026-09-12). Read before changing walls.ts, the cache, the collider, the terrain, uv.ts or the impostor quad.
updated: 2026-12-03
---

# Decisions: wall geometry

Split from [decisions.md](decisions.md) on 2026-11-03, when that page passed
200 lines. Same rules: each entry is hard to reverse, surprising without
context, and a real trade-off.

## Derived geometry may be *cached*, but only per-wall and only by whole-value key
_2026-09-13_ — `GeometryCache` keeps wall geometry between generations. The key
is `JSON.stringify` of the entire `Wall` plus the two `Level` fields
`buildWall` reads, and callers always receive a **clone**.
Rejected: caching every entity kind; keying on object identity; keying on a
hand-listed set of fields.
**Why**: the generator still rebuilds the whole document on every revision, and
that stays — regenerating everything is what makes it impossible for the scene
graph to disagree with the document. What changed is that after the 2026-09-13 edit-path
fixes the remaining cost became *concentrated*: **23 of Greenhollow's 28 ms is
wall CSG**, 82 %, across the 11 walls that carry openings. Runs are 1.5 ms and
roofs 0.3 ms, so caching those would add a class of bug for a rounding error.

The key is the whole value and not a field list because a hand-written list is
exactly what went stale in the physics cache (2026-09-12) — add a property to `Wall` tomorrow and it
participates without anyone remembering. It costs 0.02 ms for 23 walls against
20 ms of CSG. Identity was rejected outright: `editDocument` structured-clones
the document, so every entity has a new identity after every edit and an
identity key would never hit.

Cloning on the way out is not an optimisation detail but the thing that makes
it safe: the generated scene disposes what it owns, and handing out the cached
object would let one generation's teardown blank the next one's walls.

- *Consequence*: measured 30.0 ms → **5.8 ms** for a one-wall edit on
  Greenhollow. End to end in the browser the edit's longest task is 61 ms, so
  the remainder is GPU upload and React — different problems.
- *Consequence*: the cache is bounded (256 entries, oldest evicted and
  disposed). A long session visits a new key on every nudge of every wall.
- *Consequence*: `SandboxEngine` owns and frees it, because it outlives every
  generated scene by design and nothing else would.

## Wall ends are mitred where walls meet
_2026-11-03_ — in a grill with the owner. Where two walls share an end, each
wall's end is cut along the bisector of the corner, in the mesh, the collider
and the plan drawing alike. That ends the square notch at every outside corner
(todo of 2026-10-27).
Rejected: extending each wall by half the thickness of the wall it meets.
**Why**: the extension is right only at 90°. The scenes' 38 walls are all at
0° or 90°, but the Wall tool snaps to 15° steps and allows free angles, so the
cheap fix would leave the notch, or an overshoot, on exactly the corners people
draw by hand. The cost: building a wall needs to know which walls share each of
its ends, so the per-wall geometry cache's key has to include those neighbours,
and every scene's geometry, plan snapshots and renders change once.

## The terrain is cut under every slab that reaches the ground
_2026-12-02_ — the owner saw strips of grass on the floor that changed with the
camera angle. Every ground-floor slab's top lies at `level.elevation`, and all
three scenes put the ground level at 0, the terrain's plane, so the two faces
fought in the depth test. `context/terrain.ts` now builds the terrain as a
`ShapeGeometry` of the site rectangle with a hole for each slab whose vertical
span contains y = 0 (1 mm tolerance). It splits the edges of the rectangle and
the slabs at every crossing and at every vertex that lies on another edge, and
keeps a piece only when one side of it is ground and the other is not. Then it
chains the pieces into outlines: one with the ground inside it becomes a shape,
one with the ground outside it a hole in the shape around it. One pass merges touching or overlapping
slabs, clips them to the site and keeps the grass in a courtyard closed in by
slabs. Points snap to a 1 µm grid first, because Elmsgate's `slab-house` and
`slab-forecourt` meet at -1.4000000000000004 and -1.4. A slab wholly above the
ground (Elmsgate's `slab-first`) keeps the grass under it; a slab whose outline
crosses itself is left uncut with one `console.warn`; with nothing to cut the
terrain is the old `PlaneGeometry`. The cut terrain carries the plane's UVs, and
textured ground still gets `attach`'s box projection, so the grass scale does not
change.
Rejected: lifting the slabs or the level (`level.elevation` is the floor's top
by definition, so that is a schema bump); `polygonOffset` on the terrain
material (WebGL only, the path tracer ignores it, and placements and scatter
share that material); a logarithmic depth buffer or a nearer near plane
(precision is not what fails: coplanar faces fight at any precision).
**Why**: in the generator one change fixes the viewport and the path tracer, for
every scene and for slabs drawn later with the Floor tool, and the document does
not change.
- *Consequence*: physics keeps its own terrain box (`packages/physics/src/colliders.ts`);
  the cut is visual only.
- *Consequence*: `packages/geometry/test/terrain.test.ts` casts rays down
  through every ground slab of the three scenes and fails if one meets the
  terrain at the slab's top; it also checks the terrain's upward area against
  `polygonNetArea` of the site less the cut slabs.

## A material turns its texture in the UVs, a quarter turn at a time
_2026-12-03_ — `textureRotation` (0, 90, 180 or 270, absent meaning 0) is turned in `boxProjectUv`
(`packages/geometry/src/uv.ts`), which `generateScene` calls with `textureRotation / 90` quarter turns: one turn maps
a face's projected (u, v) to (v, -u), so at 90 an image's width runs up a wall, or along z on a floor, instead of
along the wall or along x. Rejected: `THREE.Texture.rotation`, which needs a texture per material (two materials share
one slug's maps) and its own check in the path tracer. **Why**: the raster view and the path tracer read the same
`uv` attribute (the tracer also derives its tangents from it), so one change turns both.

## The atlas cell is authoritative; the consumer letterboxes (2026-09-12)

Moved here from [decisions-scene.md](decisions-scene.md) on 2026-12-02, when that page reached 200 lines.

An impostor cell is a **square** of `max(sx, sy, sz)` metres centred on the
bounding-box centre — that is what `assets/bake/impostor.js` renders, and the
consumer adapts to it.

- *Rejected*: making the baker frame tightly and record the real extent. It
  wastes less atlas, which is a genuine benefit, but it needs every existing
  bake redone on a GPU and it changes the meta format. The consumer already has
  everything it needs: `impostor.json` records `size`.
- *Why it mattered*: `buildImpostorGeometry` was building its quad from
  `max(sx, sz) / sy` — the subject's *own* aspect — which equals the cell only
  when the subject is as wide as it is tall. Every tree in the forest was 5.8 %
  too narrow. A shrub baked at `[6, 2, 6]` would have drawn two thirds of a
  metre of shrub hovering 0.67 m above the ground.
- *Consequence*: the quad is the subject's box and the UVs name the
  sub-rectangle of the cell it occupies, rather than the quad being the whole
  square cell with the empty parts alpha-tested away. Same picture; no geometry
  below the terrain.
