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

## Outcome (2026-12-08)

Built in one session: `64e7ae1`.

- **The rule.** `isBlendWithoutAlpha` in `packages/geometry/src/assets.ts` (module-private): a `MeshStandardMaterial`
  that is `transparent`, not `depthWrite`, at opacity 1, with no `alphaMap`, no transmission (a
  `MeshPhysicalMaterial`), and a colour map that is absent or has `userData.mimeType` `image/jpeg`. `prepareAsset`
  sets its opacity to 0.1 and pushes its part with `glazing: true`; `AssetPart.glazing` is optional, so every other
  part is built as before.
- **The shadow.** The placements loop in `generateScene` sets `castShadow = false` on a glazing part's mesh; it still
  receives shadows.
- **What it catches.** Scanned every glTF in `assets-src/` plus `hanging_picture_frame_02` (downloaded to a scratch
  folder for the shot): two `BLEND` materials, both caught: `hanging_picture_frame_02_glass` and `electric_stove_glass`,
  the oven door of Greenhollow's cooker. No other downloaded model has a `BLEND` material.
- **Tests.** `packages/geometry/test/glazing.test.ts` (new, 10 cases): the JPEG pane and the pane with no map become
  glazing at 0.1, still transparent with no depth write; the painting behind is untouched; a PNG or WebP map, an
  opacity of 0.5, an alpha map, an opaque material and a transmitting `MeshPhysicalMaterial` are left as loaded; a
  placed glazed model's glass casts no shadow while its painting does. Every existing asset and placement test passes
  unchanged.
- **Shots** in [verify/2026-12-08-glazing](../../verify/2026-12-08-glazing/), 1280x800 light, No roofs, 12:30: the
  frame hung on Bedroom 1's east wall in a scratch copy of Greenhollow served to the app by Playwright (before: a black
  panel; after: the painting shows through), and the cooker in the real scene (before: a flat black oven window; after:
  the dark oven cavity through the glass). The scratch model was removed from `assets-src/` afterwards.
- **Deviation.** The cooker's oven door changes too, which the brief did not foresee; it reads as glass now, so it
  stays. The scenes do not change, and `npm run scenes` is untouched by the rule (it reads no models).
- **Not seen:** a path-traced render (software GL never finishes one), so the path tracer's handling of the 0.1
  opacity is unverified here.
