---
title: What the cancel and drop briefs left
created: 2026-12-25
status: open
---

# What the cancel and drop briefs left

Seen by the builder of briefs 53 and 55. Neither was changed, and the code before them did the same or wasn't measured.

1. **A finished render leaves something behind.** After the first one, `renderer.info.memory` had 10 more geometries and 5
   more textures. Not measured: whether that grows with each render. Three renders in a row, with the numbers after each,
   would tell. If they grow, it becomes a brief. (Cancelled renders leave nothing since brief 53.)
2. **A drop writes X and Z back with rounding:** -3.7 becomes -3.700000047683716 (`dropToRest` in
   `packages/physics/src/world.ts`), because the physics engine counts with single precision. Nobody sees it on the
   screen, but it makes a scene file's diff longer. Only Y changes in a drop, so X and Z can stay as they were when the
   model didn't slide.
