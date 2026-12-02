---
title: Placed models draw in the lawn's material, and their own textures ship unused
created: 2026-12-02
status: promoted
tags: [web, fix]
---

Promoted to [task 24](../briefs/done/24-placed-models-keep-their-own-materials.md), built 2026-12-02.

**What happens.** A placement (an armchair, a coffee table, the garden set) draws its model's shape in the site's
terrain material: `generateScene` attaches it with `doc.site.terrain.material` (`packages/geometry/src/index.ts`, the
placements loop). `prepareAsset` (`packages/geometry/src/assets.ts`) keeps only the merged geometry and drops the
glTF's materials. On Greenhollow the armchair therefore wears the lawn's grass
(`corpus/verify/2026-12-02-assets/greenhollow-1280-light-hearth-no-roofs.png`).

**What it costs.** The web build ships each placed model as it is, glTF textures included: about 29 MB of the 41.8 MB the
build shipped on 2026-12-02 is those 2k textures. Every visitor downloads and decodes them, and nothing draws them.

**Why it matters now.** Tasks 21 and 22 furnish Greenhollow's rooms with placed models. Unless a placement keeps its own
materials, every sofa, bed and table will be drawn in grass.

**A direction, not settled.** Keep the glTF's materials per part (`prepareAsset` merging by material, not into one
geometry), or let a placement name a material. Then ship the model's textures at 1k, as the build already does for the
material maps.
