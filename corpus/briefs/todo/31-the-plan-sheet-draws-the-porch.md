# Task 31: The plan sheet draws the porch

**Depends on:** 19 (Greenhollow's prispă) and 18 (the `veranda` run).

**Builder:** Opus (the sheet's wall selection and a new kind of line, with snapshots that move).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/the-plan-sheet-leaves-out-the-porch.md](../../todos/the-plan-sheet-leaves-out-the-porch.md), captured
2026-12-03. Greenhollow's prispă has plank walls 0.9 m high on three sides (`porch-w`, `porch-n`, `porch-s`, with the
gaps `gap-garden` and `gap-lawn` running their full height), five oak posts (the `porch-posts` veranda run) and a
lean-to roof, all west of the house wall's outside face (x -5.65). The plan sheet shows none of it: `subjectWalls`
(`packages/drawing/src/plan.ts`) keeps the envelope (the wall group enclosing the largest box) and the walls whose
both ends lie inside that box, and the sheet draws no runs. `wallSolids` (`packages/drawing/src/linework.ts`) draws
every wall as cut at 1.2 m (`CUT_HEIGHT`), whatever its height.

The veranda's posts are laid out in `verandaParts` (`packages/geometry/src/subject/runs.ts`): per path segment,
`round(length / spacing)` bays (at least one), a post at each bay end, the first segment's start included. The
drawing package depends on `@solstice/schema` only, not on three.

The todo held this back because `planSvg`'s output changes for a scene with walls outside the envelope, so the
snapshots in `packages/drawing/test/__snapshots__/` move and need a look. The owner's go came on 2026-12-08.

## Decisions

- **Attached walls join the sheet.** A wall group that is not the envelope joins when one of its walls has an end
  within the envelope's box grown by half the envelope's thickest wall (so a wall that starts on the house's outer
  face counts). Detached groups (a garage, a greenhouse, a boundary wall) stay off, as today.
- **A wall lower than the cut is drawn as seen, not cut.** Its outline only, at `WEIGHT.seen`, no poché; an opening
  that runs its full height is a gap in it, and gets no door symbol. A wall at or above the cut draws as today.
- **Veranda posts within the sheet are drawn cut.** A `veranda` run whose path lies within the drawn walls' extent
  (grown by its post width) draws each post as a filled square of the run's width, as a cut solid. The post stations
  move into one function in `@solstice/schema`'s `derive/` that `verandaParts` also reads, so the 3D posts do not
  move (the scene meshes are byte-identical).
- **Everything else stays off the sheet:** other runs, placements, the porch's roof and its bench.
- **The snapshots move only where a scene has attached walls or such a run.** Each moved snapshot is looked at
  (rendered to PNG) before it is accepted.

## Files you OWN

- `packages/drawing/src/plan.ts`, `packages/drawing/src/linework.ts` (a low-wall outline helper, if needed),
  `packages/drawing/src/style.ts` (no new weights expected)
- `packages/schema/src/derive/` (the post stations) and its export, `packages/geometry/src/subject/runs.ts` (reads
  them)
- `packages/drawing/test/plan.test.ts`, the snapshots under `packages/drawing/test/__snapshots__/`, a schema test for
  the stations
- `corpus/verify/2026-12-08-plan-porch/` (new), `corpus/wiki/drawing.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- The editor's plan view (`apps/web/src/ui/plan/`): it draws every wall already.
- The scenes.

## Steps

1. Tests first, on small documents: a house with a U of 0.9 m walls starting on its west face is drawn with the U as
   outline-only paths with a gap where a full-height opening is; a detached group stays off; a veranda run along the
   U draws one square per station; a wall at the cut height draws as today.
2. The stations function, `verandaParts` on it, and a test that its stations equal the post boxes' centres.
3. The sheet: the selection, the low-wall outline, the posts.
4. Update the snapshots that move; render each moved sheet to PNG (Playwright) and look at it; put Greenhollow's
   before and after into `corpus/verify/2026-12-08-plan-porch/`.

## Acceptance

- [ ] Greenhollow's ground sheet shows the porch's three low walls with their two gaps, and its five posts.
- [ ] Detached walls are still off every sheet; the sheets that hold no attached walls and no veranda are
      byte-identical.
- [ ] `npm run scenes` changes nothing; `npm run check` exits 0.

## Owner steps

- Look at the before and after sheets.
