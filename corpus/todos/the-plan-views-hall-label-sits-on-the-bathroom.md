---
title: The editor's plan view puts an L-shaped room's label outside the room
created: 2026-12-02
status: promoted
tags: [web, fix]
---

Promoted to [task 28](../briefs/done/28-the-plan-view-labels-an-l-shaped-room-inside-it.md), built 2026-12-08.

**What happens.** Since Greenhollow's new plan (2026-12-02), the hall is L-shaped, and the editor's plan view draws its
"HALL" label over the bathroom (`corpus/verify/2026-12-02-plan/after-1280-light-plan.png`). The printed plan sheet was
fixed in the same change; the editor was outside that change's files.

**Where.** `apps/web/src/ui/plan/LevelDrawing.tsx:139-140` places each room label at its bounding-box centre.

**Suggested fix.** Use `labelPoint(room.polygon)` from `@solstice/drawing` (`packages/drawing/src/plan.ts`, already a
dependency of the web app), which keeps the bounding-box centre when it lies inside the room and otherwise takes the
room's pole of inaccessibility; the width check that hides a label stays. Add a case to the plan view's tests with an
L-shaped room.
