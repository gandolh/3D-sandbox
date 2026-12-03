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
