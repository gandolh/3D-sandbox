---
title: Blended glass with no alpha draws as an opaque panel
created: 2026-12-03
status: promoted
tags: [web, geometry]
---

Promoted to [task 30](../briefs/done/30-blended-glass-with-no-alpha-draws-as-clear-glazing.md), built 2026-12-08.

**What happens.** Poly Haven's `hanging_picture_frame_02` has a `_glass` material with `alphaMode: BLEND`, but its
colour map is a JPEG (no alpha) and its UVs land on a near-black patch (17, 17, 17) of the frame's texture, roughness
about 0.09. Three's loader keeps the material as it is, so the pane draws opaque and near-black over the painting: the
picture reads as a black panel in a white frame (seen 2026-12-03 while furnishing Greenhollow's Bedroom 1, which took
carved plates instead).
`hanging_picture_frame_01` and `hanging_picture_frame_03` have the same `BLEND` glass material;
`fancy_picture_frame_01` has none.

**Where.** `packages/geometry/src/assets.ts` (`prepareAsset` keeps each glTF material as loaded) and the web loader
in `apps/web/src/engine/AssetLoader.ts`; the path tracer would read the same material.

**Suggested fix.** When a `BLEND` material has no alpha source (no `baseColorFactor` alpha below 1 and a colour map
without an alpha channel), either drop that mesh part or draw it as a clear, thin glazing (opacity about 0.1, no depth
write), and name the rule in `decisions-interiors.md`. A test with a stub glTF holding such a pane over a coloured
plane.
