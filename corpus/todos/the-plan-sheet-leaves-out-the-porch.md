---
title: The plan sheet leaves out the porch
created: 2026-12-03
status: promoted
tags: [drawing]
---

Promoted to [task 31](../briefs/done/31-the-plan-sheet-draws-the-porch.md), built 2026-12-08.

# The plan sheet leaves out the porch

Captured 2026-12-03 from task 19's build. Greenhollow's prispă has board walls 0.9 m high on three sides, five oak
posts and a lean-to roof, all west of the house wall's outside face (x -5.65). The plan sheet doesn't show any of
it: `subjectWalls` (`packages/drawing/src/plan.ts:153`) draws only the house envelope and the walls inside its box, and
the sheet draws no runs or placements. A porch is part of the house's plan, so the sheet should at least draw the
porch's low walls (as low walls, with their gaps) and its posts.

Not a brief yet: it changes `planSvg` output for every scene with walls outside the envelope, so the plan snapshots
move and need a look.