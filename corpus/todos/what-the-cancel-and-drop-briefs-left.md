---
title: What the cancel and drop briefs left
created: 2026-12-25
status: promoted
---

# What the cancel and drop briefs left

Promoted on 2026-12-27 to [task 58](../briefs/done/58-a-finished-render-leaves-nothing-on-the-graphics-chip.md), [task
59](../briefs/done/59-a-drop-keeps-x-and-z-when-the-model-did-not-slide.md), [task
60](../briefs/blocked/60-the-view-buttons-title-is-right-about-the-context.md) (waits for its drawing) and [task
61](../briefs/done/61-the-unused-checkbox-goes.md).

Seen by the builder of briefs 53 and 55. Neither was changed, and the code before them did the same or wasn't measured.

1. **A finished render leaves something behind.** After the first one, `renderer.info.memory` had 10 more geometries and 5
   more textures. Not measured: whether that grows with each render. Three renders in a row, with the numbers after each,
   would tell. If they grow, it becomes a brief. (Cancelled renders leave nothing since brief 53.)
2. **A drop writes X and Z back with rounding:** -3.7 becomes -3.700000047683716 (`dropToRest` in
   `packages/physics/src/world.ts`), because the physics engine counts with single precision. Nobody sees it on the
   screen, but it makes a scene file's diff longer. Only Y changes in a drop, so X and Z can stay as they were when the
   model didn't slide.

**From briefs 51, 54 and 56 (2026-12-25)**

3. **The View button's title may be wrong.** It says "Renders and the scene file ignore it". Context sits in that menu since
   brief 56, and a render copies the scene as it is built, with or without the context (read in the code, not run). If a
   render follows it, the title should say so: a word on the screen, so it is shown first.
4. **`apps/web/src/components/ui/Checkbox.tsx` has no user left,** only its tests. It can go with the next change there.
5. **With a long shot name picked,** the scene picker gets narrow: 130 of its 182 px in Greenhollow. That is the rule of
   brief 56, which lets only the picker give way.
