# Task 29: The front roses stay out of the house

**Depends on:** 22 (Bedroom 1 furnished; the stray rose shows in its shots).

**Builder:** Sonnet (one scene source line, the scene regenerated, shots).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/the-front-roses-grow-into-bedroom-1.md](../../todos/the-front-roses-grow-into-bedroom-1.md), captured
2026-12-03. Greenhollow's `roses-west` scatter field covers `rect(-4.2, -21, 1.8, 19)`, x -4.2 to -2.4 and z -21 to
-2, and excludes only the paving (`keepOff()`). The house (`HOUSE = rect(-5.5, -32, 11, 12)`, walls 0.3 m on the
footprint) has its front wall's outer face at z -19.85, so the field's last 1.15 m lies inside the house. Two of its
nine shrubs land there: `shrub_03` at (-4.05, -20.90) inside Bedroom 1 in front of the street window `w-f1`, and
`shrub_02` at (-3.30, -20.00) in the wall itself (`corpus/verify/2026-12-02-night-rooms/`).

`scatterInstances` (`packages/schema/src/derive/scatter.ts`) draws its points in sequence from one seed and sizes the
target from the net area (`polygonNetArea`, a true intersection), so an excluded region drops the points that fall in
it and shifts the stream after the first one; shrinking the area instead would move every point.

## Decisions

- **Exclude the house, don't shrink the field.** A `HOUSE_OUTSIDE` polygon, the footprint grown by half the wall
  thickness to the walls' outer faces, joins `roses-west`'s `exclude` through `keepOff(HOUSE_OUTSIDE)`. The roses
  drawn before the first point in the house keep their places; the target drops from 9 to 8.
- **`roses-east` takes the same exclude.** It ends at z -16 today, so the house does not reach it and its instances
  must come out byte-identical; the exclude guards it if either field moves.
- Nothing else in the scene changes.

## Files you OWN

- `scenes/src/greenhollow.ts` (the two rose fields and the new constant), `scenes/greenhollow.scene.json`
  (regenerated)
- `corpus/verify/2026-12-08-roses/` (new), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `packages/schema/src/derive/scatter.ts` and the other scenes' sources.

## Steps

1. A check first, in a scratch script: list `roses-west`'s instances today and after; none after lies inside
   `HOUSE_OUTSIDE`, and `roses-east`'s list is identical.
2. Make the change; `npm run scenes` twice (the second changes nothing);
   `npm run solstice -- lint scenes/greenhollow.scene.json`: 0 errors, 0 warnings.
3. Shots at 1280x800 light, before and after: the Approach shot, and Bedroom 1 from its door, into
   `corpus/verify/2026-12-08-roses/`.

## Acceptance

- [ ] No rose stands inside the house's outer outline; `roses-east`'s instances are unchanged.
- [ ] Only `greenhollow.scene.json` changed, and only in the two rose fields' `exclude` lists (the file holds the
      fields, not their instances).
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the Approach shot: the front roses are reshuffled. `node cli.ts solstice deploy`.

## Outcome (2026-12-08)

Built in one session: `bd0249b`.

- **The change.** `HOUSE_OUTSIDE` in `scenes/src/greenhollow.ts` is the house's outer outline, x -5.65 to 5.65 and z
  -32.15 to -19.85, written from `HOUSE_OUT_W` and three new edge constants so the scene file holds -19.85 rather than
  a float tail. Both rose fields take `exclude: keepOff(HOUSE_OUTSIDE)`.
- **The roses.** `roses-west` drew 9 shrubs, 2 inside the outline (the first of them was the stream's first point);
  it now draws 8, none inside, so all 8 moved. The nearest to the front wall stands at z -18.46, 1.39 m out.
  `roses-east`'s 4 shrubs are identical before and after (checked with a scratch script over `scatterInstances`).
- **The scene.** `greenhollow.scene.json` changed only in the two `exclude` lists; a second `npm run scenes` changed
  nothing; lint 0 errors, 0 warnings.
- **Shots** in [verify/2026-12-08-roses](../../verify/2026-12-08-roses/), 1280x800 light: the Approach shot at 17:20,
  and Bedroom 1 from its door, No roofs, 12:30, 18 mm, aimed through the app's `solstice:frame` event (so the corner
  still says 50 mm). Before, a shrub stands between the bed and the street window; after, the room is clear and the
  roses show through the window, outside. The roses draw as proxy cones on this machine, as in the shots of
  2026-12-02.
- **Checks.** The geometry, schema, drawing and web scene tests pass (583); `npm run check` runs once after the last
  brief of this run.
