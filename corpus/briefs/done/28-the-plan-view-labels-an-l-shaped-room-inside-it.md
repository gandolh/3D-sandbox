# Task 28: The editor's plan view labels an L-shaped room inside the room

**Depends on:** nothing.

**Builder:** Sonnet (one call swapped and one test).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/the-plan-views-hall-label-sits-on-the-bathroom.md](../../todos/the-plan-views-hall-label-sits-on-the-bathroom.md),
captured 2026-12-02. Since Greenhollow's new plan (2026-12-02) the hall is L-shaped, and the editor's plan view draws
"HALL" over the bathroom (`corpus/verify/2026-12-02-plan/after-1280-light-plan.png`): `LevelDrawing.tsx` puts each
room label at its bounding-box centre. The printed sheet already uses `labelPoint(polygon)` from
`packages/drawing/src/plan.ts`, which keeps the bounding-box centre when it lies inside the room and otherwise takes
the room's pole of inaccessibility. `@solstice/drawing` is already a dependency of the web app.

## Decisions

- `LevelDrawing.tsx` places the label at `labelPoint(room.polygon)`. The width check that hides a label stays as it is
  (the room's bounding-box width against the name's length), so which labels show does not change.
- A convex or rectangular room keeps today's position exactly.

## Files you OWN

- `apps/web/src/ui/plan/LevelDrawing.tsx`
- `apps/web/test/plan-view.test.tsx`
- `corpus/verify/2026-12-08-plan-label/` (new), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `packages/drawing/` (the printed sheet is already right; its snapshots must not move).

## Steps

1. A failing test first: an L-shaped room whose bounding-box centre lies outside it gets its label inside the polygon;
   a rectangular room's label stays at its centre.
2. Swap the call. `npm run check:fast` and the test file.
3. Shot: Greenhollow's plan view at 1280x800 light, after, into `corpus/verify/2026-12-08-plan-label/`.

## Acceptance

- [ ] The L-shaped room's label lies inside the room; rectangular rooms' labels have not moved.
- [ ] In the after shot "HALL" sits in the hall, not on the bathroom.
- [ ] `npm run check` exits 0, and the plan sheet snapshots are unchanged.

## Owner steps

- Look at the after shot. `node cli.ts solstice deploy` with the other web changes.

## Outcome (2026-12-08)

Built in one session: `9f654b4`.

- **The change.** `LevelDrawing.tsx` places each room label at `labelPoint(room.polygon)` from `@solstice/drawing`. The
  width check that hides a label still reads the bounding box, so the same labels show as before.
- **Test.** `plan-view.test.tsx`, "room labels": an L-shaped hall's label lies inside its polygon, and a rectangular
  room's sits at its centre to 1e-6 m.
- **Shots** in [verify/2026-12-08-plan-label](../../verify/2026-12-08-plan-label/), Greenhollow's plan view at 1280x800
  light, zoomed on the house: before, HALL sits on the bathroom's wall; after, it sits in the hall's west-east arm.
- **Checks.** `plan-view.test.tsx` and the drawing package's tests (50) pass, the sheet snapshots unchanged;
  `npm run check` runs once after the last brief of this run.
