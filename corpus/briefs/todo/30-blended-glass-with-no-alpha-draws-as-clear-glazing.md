# Task 30: Blended glass with no alpha draws as clear glazing

**Depends on:** 24 (placed models keep their own materials, one mesh per part).

**Builder:** Opus (a material rule in the asset preparation both renderers read).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/blended-glass-with-no-alpha-draws-opaque.md](../../todos/blended-glass-with-no-alpha-draws-opaque.md),
captured 2026-12-03. Poly Haven's `hanging_picture_frame_02` has a `_glass` material with `alphaMode: BLEND`, but its
colour map is a JPEG (no alpha) and its UVs land on a near-black patch of the frame's texture, roughness about 0.09.
Three's `GLTFLoader` turns `BLEND` into `transparent: true, depthWrite: false` and keeps opacity at the base colour's
alpha, 1, so the pane draws opaque and near-black over the painting: a black panel in a white frame. Task 22 placed it
and took it out again. `hanging_picture_frame_01` and `_03` carry the same glass.

`prepareAsset` (`packages/geometry/src/assets.ts`) groups each glTF's meshes by material into `AssetPart`s and keeps
each material as loaded (it only turns `vertexColors` off). `generateScene` (`packages/geometry/src/index.ts`, the
placements loop) makes one mesh per part with `castShadow` on. The web loader (`apps/web/src/engine/AssetLoader.ts`)
and the path tracer read the same parts. `GLTFLoader` records each texture's source type in
`texture.userData.mimeType`.

## Decisions

- **A blend with no alpha source is glazing.** A material is one when the loader marked it `BLEND`
  (`transparent` and not `depthWrite`), its opacity is 1, it has no `alphaMap`, no transmission, and its colour map is
  absent or a JPEG. A PNG or WebP map may carry alpha, so it keeps today's handling.
- **Glazing draws clear and thin.** `prepareAsset` sets such a material's opacity to 0.1 (still `transparent`, no depth
  write) and marks its part `glazing: true`; `generateScene` gives a glazing part's mesh `castShadow = false`, as the
  fitted fixtures' glass already casts none. The part is kept, not dropped, so the frame still reads as glazed.
- **The rule is written down** as one entry in `decisions-interiors.md`.
- No scene changes: the frames are not placed back (the owner was asked on the board what the free slot takes).

## Files you OWN

- `packages/geometry/src/assets.ts`, `packages/geometry/src/index.ts` (the placement part's `castShadow` only)
- a new test in `packages/geometry/test/` and its fixture, built in the test (no binary glTF checked in)
- `corpus/verify/2026-12-08-glazing/` (new), `corpus/wiki/decisions-interiors.md`, `corpus/wiki/status.md`,
  `corpus/log.md`

## Files you must NOT touch

- The scenes, `apps/web/src/engine/AssetLoader.ts` (it calls `prepareAsset` and needs nothing new), the fixtures.

## Steps

1. A failing test first: a stub object with a coloured plane and, in front of it, a pane whose material is
   `transparent`, not `depthWrite`, opacity 1, a map whose `userData.mimeType` is `image/jpeg`: after `prepareAsset`
   the pane's part is `glazing` with opacity 0.1. The same pane with an `image/png` map, with opacity 0.5, with an
   `alphaMap`, or opaque, is left as it was. `generateScene` gives the glazing part's mesh no shadow.
2. The rule and the flag.
3. Check every downloaded model in `assets-src/` for materials the rule catches, and list them in the outcome.
4. Shots at 1280x800 light, from a scratch copy of Greenhollow with `hanging_picture_frame_02` on Bedroom 1's wall,
   before and after, into `corpus/verify/2026-12-08-glazing/`.

## Acceptance

- [ ] The step 1 cases pass; every existing asset and placement test passes unchanged.
- [ ] In the after shot the painting shows through the frame's glass.
- [ ] `npm run scenes` changes nothing; `npm run check` exits 0.

## Owner steps

- Look at the after shot, and say whether a picture frame should take the free model slot in Bedroom 1.
