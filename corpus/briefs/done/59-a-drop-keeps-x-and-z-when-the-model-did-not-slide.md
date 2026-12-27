# Task 59: A drop to the floor changes only the height of a model that did not slide

**Depends on:** none.

**Builder:** Sonnet: one condition in the physics package, one in the inspector, and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

"Drop to floor" writes X and Z back with tiny rounding errors: -3.7 becomes -3.700000047683716. Nobody sees it on the
screen, but the scene file's diff gets two changed numbers that nobody meant.

Two places add to it. `dropToRest` (`packages/physics/src/world.ts:122-166`) reads the position back from the physics
engine, which counts in single precision (lines 152-153). The inspector then takes the offset of the model's middle
off again (`apps/web/src/ui/Inspector.tsx:299-317`), and adding and taking off the same offset can change the last
digit too. Seen by the builder of brief 55. A small script on invented numbers shows both: single precision is off by
up to 0.000004 m below 100 m, and plus and minus the same offset changed the number in 5 of 100 cases.

## Decisions

All settled. None is open.

- **"Did not slide" means less than 1 mm on X and on Z together,** measured from where the drop started. That is far
  above the rounding and far below what a person can place by hand.
- **`dropToRest` then returns the X and Z it was given,** the same numbers. The surface below the model is looked for
  at that place.
- **The inspector keeps the placement's own X and Z** when the result's X and Z are the ones it sent. It doesn't
  calculate them back.
- **A model that slid keeps the place where it came to rest,** as today. That happens when it starts inside something
  and is pushed out.
- **Stored data stays as it is:** a drop changes the open scene in one undo step, and only a Save writes the file.
  Numbers that an earlier drop left in a scene file aren't corrected.

## Files you OWN

- `packages/physics/src/world.ts`, `packages/physics/test/world.test.ts`
- `apps/web/src/ui/Inspector.tsx` (the function `drop` only), and a test for it in `apps/web/test`

## Files you must NOT touch

- `scenes/`, `packages/physics/src/colliders.ts`, `packages/schema/src/`

## What to do

1. Tests first. In the physics package: a chair dropped at -3.7 and 2.3 comes back with exactly these numbers, a
   turned one too, and a box that starts inside a wall and is pushed out comes back where it was pushed to. In the web
   app: a drop from the inspector changes only the second number of the placement's position, for a model whose middle
   isn't at its origin.
2. Make the two changes.
3. In the browser: drop one model of Greenhollow, and save it on a copy of the repo.

## Acceptance

- In the run on a copy, the saved scene file differs from the one before in the Y of the dropped model and in nothing
  else. The other scene files are byte for byte the same.
- The tests that were in `packages/physics/test/world.test.ts` pass unchanged.
- `npm run scenes` changes no scene file.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 59). `dropToRest` in `packages/physics/src/world.ts` measures how far a model moved
along the ground, X and Z together. Below 1 mm it returns the X and Z it was given. `drop` in
`apps/web/src/ui/Inspector.tsx` then keeps the placement's own X and Z.

- Seven new tests, five in `packages/physics/test/world.test.ts` and two in `apps/web/test/drop-to-floor.test.tsx`. Four
  failed on the old code. A chair came back at -3.700000047683716, turned or not, and one that slid 0.8 mm was moved.
  With the engine's part mended alone, the inspector still turned 15.9 and 7.7 into 15.900000000000002 and
  7.699999999999999.
- The other three guard what stays. A model that starts inside a wall keeps the place the wall pushed it to, in the
  engine and in the inspector, and 0.8 mm along X with 0.8 mm along Z counts as a slide.
- Each rule broken once: a slide is never seen (4 red), a limit of 2 mm (2), a limit of 0.5 mm (1), X alone counts (2),
  X and Z are each held against the limit (1), the inspector always keeps its X and Z (1), or always calculates them
  (1).
- The run in the browser and the full `npm run check` come once for tasks 58 to 64, after the last of them. Their
  results are at the end of [task 58](58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).
