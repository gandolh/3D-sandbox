# Task 25: A material turns its texture a quarter turn, and the porch boards stand upright

**Depends on:** 19 (the prispă's `porch-boards` and `porch-deck`).

**Builder:** Opus (an additive schema field read by the UV projection that every textured surface goes through).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner picked the porch's look: Banat, "the house's clay tile roof with plain vertical boards at about
0.9 m". Task 19 built it on 2026-12-03, but its boards show **horizontal**. `porch-boards` uses Poly Haven
`brown_planks_09`, whose planks run across the image's width, and every surface's UVs come from
`boxProjectUv` (`packages/geometry/src/uv.ts`). It lays a wall face's u along the wall (x or z) and v up (y), and a
floor's u along x and v along z (`packages/geometry/src/index.ts:137` calls it with the material's `textureScale`). No
field turns a texture, so a plank texture can only run along a wall, never up it. Task 19's shots:
`corpus/verify/2026-12-02-porch/after-1280-light-*.png`.

The same limit binds task 21: its `oak_wood_planks` floors can only run east-west.

## Decisions

All settled. None of them is open.

- **A material gains `textureRotation`**, in degrees (the documents' unit): one of `0`, `90`, `180` or `270`, optional,
  absent meaning `0`. It's additive, so no schema version bump (task 18 set that precedent). Any other number fails
  validation with a message naming the four values.
- **It turns the projected UVs, not the texture object.** `boxProjectUv` takes the rotation and turns (u, v) a quarter
  turn per 90 degrees on every face it projects. Both the raster view and the path tracer read the same UVs, so they
  agree; a `THREE.Texture.rotation` would need a texture per material (`porch-boards` and `porch-deck` share one slug)
  and the path tracer's support for texture transforms would need its own check.
- **The porch walls turn 90**, so their planks stand upright, as the owner asked.
- **The porch deck turns 90 too**, so its planks run along the porch, north to south, parallel to the house wall, the
  way decking is laid across joists that run out from the house. Controller's call; the owner may overrule it.
- **Nothing else changes.** Every other material keeps no rotation, so the other scenes' files and every other surface
  stay byte-identical.

## Files you OWN

- `packages/schema/src/document.ts` (the field) and its tests
- `packages/geometry/src/uv.ts`, the call in `packages/geometry/src/index.ts`, and their tests
- `scenes/src/greenhollow.ts` (the two porch materials only), `scenes/greenhollow.scene.json` (regenerated)
- `corpus/verify/2026-12-03-porch-boards/` (new), `corpus/wiki/decisions-scene.md` or `decisions-geometry.md` (one
  line on the field), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `apps/web/src/engine/AssetLoader.ts` and the texture cache
- The other scenes' sources, any other Greenhollow material, `assets/verified.json`

## Steps

1. A test first: a box projected with rotation 90 has each face's u and v swapped as a quarter turn (one wall face and
   the top face asserted), and with no rotation it gives today's UVs exactly.
2. The schema field, its validation message, and the pass-through in `index.ts`.
3. `textureRotation: 90` on `porch-boards` and `porch-deck`; `npm run scenes` twice (the second changes nothing);
   `npm run solstice -- lint scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
4. Shots after, the same three as task 19 ("Porch, evening", from the garden path, No roofs from above) at 1280 light,
   into `corpus/verify/2026-12-03-porch-boards/`. The 390 dark view is the known 0-px canvas: record it, don't retake.
   Task 19's `shoot.mjs` recipe is in its handoff (the controller passes it on).
5. `npm run check` once at the end; status and log lines.

## Acceptance

- [ ] The step 1 test passes, and with no rotation every existing UV test passes unchanged.
- [ ] `textureRotation` outside 0/90/180/270 fails validation with the message naming the four values.
- [ ] In the after shots the porch walls' planks stand upright and the deck's run north to south.
- [ ] `npm run scenes` a second time changes nothing; only `greenhollow.scene.json` changed, and only in the two porch
      materials.
- [ ] `npm run check` exits 0 and `bash corpus/lint.sh` passes. End move `ready_for_deploy`.

## Owner steps

- Look at the after shots next to task 19's.
- `node cli.ts solstice deploy` from the vps-deploy checkout (it ships 19 and this together).

## Owner decisions

- Asked 2026-12-02 (owner, through the controller): which regional look. Answer: Banat, the house's clay tile roof with
  plain vertical boards at about 0.9 m. This brief makes the boards vertical.
- Controller's calls (2026-12-03): a UV-level quarter-turn field rather than a second texture slug, and the deck's
  planks running along the porch.

## Outcome (2026-12-03)

Built in one session: `808d495` (the test and the quarter turns in `boxProjectUv`), `fe6d086` (the schema field and
the pass-through), `cd6bd8d` (the two porch materials), `ab4ca2c` (the shots).

- **The premise held.** `attach` in `packages/geometry/src/index.ts` is the only caller of `boxProjectUv`, and every
  surface drawn in a document material goes through it: walls, slabs, run structures, roofs, the terrain (its own UVs
  are overwritten when its material has a map), masses, roads, paving and the proxy placement. Scatter proxies,
  climber leaves, impostors and placed models keep their own UVs and never read `textureScale` either, so the rotation
  does not reach them.
- **The convention.** `boxProjectUv(geometry, tile, quarterTurns = 0)`; `generateScene` passes
  `textureRotation / 90`. One turn maps each face's projected (u, v) to (v, -u), so the image turns a quarter turn
  counter-clockwise in the face's own (u, v) frame; two give (-u, -v), three (-v, u), and any whole number wraps. At
  90 the image's width, which runs along a wall (or along x on a floor), runs up the wall (or along z). With no turn
  the code path and the UVs are today's exactly. A turn never mirrors the image (each triangle keeps its winding).
- **The schema.** `Material.textureRotation`: `z.literal([0, 90, 180, 270], "texture rotation: 0, 90, 180 or 270
  degrees").optional()`. No default, so a material without it serialises as before; `schemaVersion` stays 1.
- **Both renderers.** The raster view reads the geometry's `uv` attribute. The path tracer
  (`three-gpu-pathtracer` 0.0.24) packs the same attribute (`PathTracingSceneGenerator` attributes, sampled at
  `ATTR_UV`) and computes tangents from it, since no builder sets a `tangent` attribute, so its normal maps follow the
  turn too. Read in the code; not rendered.
- **Greenhollow.** `porch-boards` and `porch-deck` take `textureRotation: 90`. `greenhollow.scene.json` gained those two
  lines and nothing else; a second `npm run scenes` changed nothing (the three files' hashes held); the lint reports 0
  errors and 0 warnings.
- **Tests.** `packages/geometry/test/uv.test.ts`: today's UVs value by value on a wall face and the top, the quarter
  turn on both, each of 1, 2, 3, 4 and -1 turns against the unturned UVs, no mirroring, and a one-wall scene through
  `generateScene` with a stubbed map (the image's width along the wall with no rotation, up it at 90; this one fails
  without the `index.ts` change). `packages/schema/test/document.test.ts`: the four values round-trip; 45, -90, 360,
  90.5, `"90"` and `null` fail at `materials.boards.textureRotation` with the message; no rotation is written back.
- **Shots** in [verify/2026-12-03-porch-boards](../../verify/2026-12-03-porch-boards/), 1280x800 light, the same three
  as task 19. In "Porch, evening" the parapet's planks stand upright where task 19's frame shows them horizontal. The
  from-the-path frame has the north boards in shadow, as in 19's. Two extra frames from one camera over the porch's
  west side (No roofs), before (the routed scene module with `textureRotation` taken out) and after, show it plainly:
  horizontal boards and deck planks running east-west toward the house, then upright boards and deck planks running
  north-south along the porch. 19's from-the-path and from-above frames are framed closer than the shared shot script's
  cameras give, and a fresh browser gives the script's framing, so those two pairs do not line up exactly; the deck
  pair carries the comparison. The 390x844 dark frames were not taken: the 3D view there still measures 0 px wide.
- **Checks.** `npm run check` exit 0 at `ab4ca2c` (70 test files, 1076 tests); only corpus files changed after it, and
  `bash corpus/lint.sh` passed on the closeout. Not seen: a path-traced render (software GL never finishes one).
