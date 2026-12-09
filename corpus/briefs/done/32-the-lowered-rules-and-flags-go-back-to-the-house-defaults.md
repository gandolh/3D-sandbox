# Task 32: The lowered rules and flags go back to the house defaults

**Depends on:** 05 (the house style harness).

**Builder:** Opus (the plan tools' hooks are reworked without changing how they draw).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/the-rules-and-flags-left-lowered-for-now.md](../../todos/the-rules-and-flags-left-lowered-for-now.md),
captured 2026-12-01. Three configs sit below the house default, each waiting on a code change:

1. **`.dependency-cruiser.cjs`** sets `no-circular` to `warn` (2026-11-11): `packages/solar/src/sky-map.ts` imports
   `SunVector` from `packages/solar/src/index.ts`, which re-exports `sky-map.ts`.
2. **`eslint.config.js`**, block `solstice/plan-tools-compiler-rules-warn`, lowers `react-hooks/refs`,
   `react-hooks/set-state-in-effect` and `react-hooks/immutability` to `warn` for `apps/web/src/ui/plan/use*Tool*.tsx`
   (2026-11-11). 18 warnings on 2026-12-08: 13 `refs`, 4 `set-state-in-effect`, 1 `immutability`, in
   `useAreaTools.tsx`, `useOpeningTool.tsx`, `useSelectTool.tsx` and `useWallTool.tsx`. The tools mirror state into a
   ref during render so a window key listener bound once reads the latest value, and reset state in an effect when the
   document or level changes.
3. **`knip.config.js`** ignores `@dimforge/rapier3d-compat` in `packages/geometry` (2026-11-11): the package declares it
   and never imports it (the physics package does).

React is 19.3.0, so `useEffectEvent` is available, and `eslint-plugin-react-hooks` 7.1.1 knows it.

## Decisions

- **The cycle goes by moving the type.** `SunVector` moves to its own module in `packages/solar/src/`, which
  `index.ts` re-exports and `sky-map.ts` imports from. `no-circular` goes back to the preset's severity (the override
  is deleted, so `.dependency-cruiser.cjs` only extends the preset).
- **The plan tools stop writing refs during render.** A key or pointer listener that must read the latest state reads
  it through `useEffectEvent`, or the ref is written in an event handler or an effect, not in the render body. State
  that resets when the document or level changes resets by the "adjust state while rendering" pattern (a stored
  previous key compared during render) or by a `key` on the owner, not in an effect. The block in
  `eslint.config.js` is deleted.
- **How the tools behave does not change.** The existing tool tests (`wall-tool.test.tsx`,
  `opening-room-tools.test.tsx`, `undo.test.tsx`, `plan-view.test.tsx`, `wall-drawing.test.ts`) pass unchanged; any
  test added only pins today's behaviour.
- **The dependency goes.** `@dimforge/rapier3d-compat` leaves `packages/geometry/package.json` and the lockfile, and the
  `packages/geometry` entry leaves `knip.config.js`.
- The todo closes with the last item.

## Files you OWN

- `packages/solar/src/` (the new type module, `index.ts`, `sky-map.ts`), `.dependency-cruiser.cjs`
- `apps/web/src/ui/plan/use*Tool*.tsx` and any helper they need beside them, `eslint.config.js`
- `packages/geometry/package.json`, `package-lock.json`, `knip.config.js`
- `corpus/todos/the-rules-and-flags-left-lowered-for-now.md` (closed), `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `vendor/house-style/` (generated; never edited).
- The plan view's drawing (`LevelDrawing.tsx`, `PlanSurface.tsx`) beyond what a tool hook's signature forces.

## Steps

1. The solar type move; `npm run check:conventions` shows no `no-circular` warning; delete the override.
2. The plan tools, one file at a time, each followed by its tests; then delete the ESLint block and run
   `npx eslint apps/web/src/ui/plan`.
3. Drop the dependency with `npm uninstall --workspace @solstice/geometry @dimforge/rapier3d-compat`; check that
   `packages/physics` keeps it at 0.20.0 and the lockfile pins stay exact; delete the knip entry.
4. Drive the plan tools once in the dev app (draw a wall chain, place a door, a room and a floor, undo, switch level)
   and compare with the behaviour before.

## Acceptance

- [ ] `.dependency-cruiser.cjs`, `eslint.config.js` and `knip.config.js` hold no lowered rule or ignore from the todo.
- [ ] `npm run check:conventions` and `npx eslint .` report no warning from these rules.
- [ ] Every existing plan tool test passes unchanged; `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` with the other web changes.

## Outcome (2026-12-08)

Built as specified, in two commits (`5f8df54`, `d2bcc14`). The three configs are back to the house defaults.
`brief-board` is not installed in the cloud session this was built in, so nothing went on the board.

- **The cycle.** `SunVector` lives in `packages/solar/src/vector.ts`; `index.ts` re-exports it and `sky-map.ts` imports
  from it. `.dependency-cruiser.cjs` only extends the preset; dependency-cruiser reports no violation.
- **The dependency.** `@dimforge/rapier3d-compat` left `packages/geometry/package.json` and its two lockfile entries;
  `packages/physics` keeps it at 0.20.0. `npm uninstall --workspace` also rewrote unrelated `libc` fields across the
  lockfile (the session's npm is older than the one that wrote it), so the two entries were removed by hand instead;
  `npm ci` installs from it. The `packages/geometry` entry left `knip.config.js`, and knip reports nothing about it.
- **The plan tools.** No ref is written during render. Each window key listener reads the latest state through
  `useEffectEvent` (wrapped in a listener the effect adds, bound on `active` only); the tools' pointer handlers read
  state from the render that made them, which `PlanSurface` calls on every event. What a tool has in progress resets
  when the document, level or tool changes through `useChanged` (new, `src/ui/plan/useChanged.ts`): it keeps the last
  value in state and reports a change while rendering, and `toolScope` builds the key. The wall tool's chain is
  trimmed to the walls still standing the same way, keyed on `level.walls`. The ESLint block is gone;
  `npx eslint apps/web/src/ui/plan --max-warnings 0` is clean and `npx eslint .` reports none of these rules.
  `.claude/rules/web.md` says how the tools read state now.
- **Behaviour.** The five tool test files pass unchanged (81 tests). Two tests in `wall-tool.test.tsx` pin what the
  tools already did, and pass on the code before and after: Ctrl+Z mid-chain steps the chain back to the last wall
  standing, and a level change drops the chain in progress. A Playwright run drove the dev app through 44 steps
  (a clicked and a typed wall chain, Shift, Escape twice, a right-click; a door with a typed distance; a room; a
  floor; three undos; opening Elmsgate and switching its level mid-chain) on the code before and after; the tool
  state matched at every step (the only difference was the status bar's model-load message arriving at another
  moment).
- **One edge.** Before, a document or level change that also changed the walls ran the reset effect and the trim
  effect in the same commit, and the trim could put back a chain the reset had cleared. Now the reset wins. No test or
  driven step reached that case.
