# Task 37: Security updates: zod and the test tools

**Depends on:** Task 36 (the focus rings): house-style 1.8.0's new check, which 1.9.0 includes, fails until they are fixed. Step 1 waits for my-personal-skills 70 (house-style 1.9.0); the other steps don't.

**Builder:** Sonnet: pinned versions and the checks that prove them.

**Before you start:** run `brief-board guide`.

## Context

`npm audit` reports 13 findings here. The one in the app's own code is `zod`, which checks every scene file and can run out of memory on a large list. This brief takes them all to zero.

It comes from an audit of every dependency in the estate on 2026-12-12. A package moves for one of three reasons: a known fault, the end of its support, or a fix this repo needs. A newer version alone is not a reason.

## What reaches the running app

In the app: `zod`, in the API and the schema package. `happy-dom` and its `ws` run only in tests; the rest is in the lint tools.

## What changes

| Folder | `npm audit` today | After |
|---|---|---|
| root | 13 (1 critical, 3 high, 9 moderate) | 0 |

The After column was tested on a copy of each lockfile. On 2026-12-12 that lockfile also went through an install, the typecheck, the tests and a build in a container on Node 26.15.0; Task 38 has the result. No lint, no image build and no run on Node 24 yet; that is this brief's job.

| Package | Now | To | Where | Why |
|---|---|---|---|---|
| `zod` | 4.6.2 | 4.6.7 | `apps/api/package.json`, `packages/schema/package.json` | memory exhaustion while validating a large constrained list |
| `happy-dom` | 20.14.5 | 21.0.4 | `apps/web/package.json` | tests only: untrusted HTML could run code and reach files or the network |

These follow inside the ranges the lockfile already allows: `cross-spawn` 7.1.2, `minimatch` 11.0.12, `ws` 8.23.2.

## Decisions

All settled. None is open.

- **Node 26 comes next, in Task 38.** This one still runs on Node 24.
- **If one new version breaks something a small change can't fix, leave that one at its old version**, finish the rest, and say so in the outcome and in a todo. Nothing here is worth a rewrite.
- **Never `npm audit fix --force`.** What it offers here are downgrades.

## What to do

1. House-style first, as its own commit: `npm run house-style:sync -- house-style-v1.9.0`, then `eslint` 10.17.0 and `typescript-eslint` 8.75.0 in the `package.json` beside it. Fix what the newer lint finds without lowering a rule.
2. Set the versions above. Then `npm install --ignore-scripts`, and `npm update --ignore-scripts minimatch`, because a plain install keeps the old copies the lockfile already holds. Then `npm audit fix --ignore-scripts`.
3. Run `npm run check` at the root.

## Files you OWN

- Every `package.json` named above, and `package-lock.json`
- `vendor/house-style/`, through the sync only
- `corpus/wiki/status.md`, the pages that name a version, `corpus/log.md`

## Files you must NOT touch

- The app's source, except where a new version's types or lint force a change. Name each one in the outcome.
- The lint rules and the compiler's flags, and any `.env`

## Acceptance

- `npm audit` reports 0, and `npm ci` passes with install scripts still blocked.
- The checks of the last step all exit 0.
- `npm run solstice -- lint` on every stored scene gives the same answer as before.
- The scene tests draw the same pictures (`npm run scenes`, part of the check).
- The outcome names the owner step: deploy `solstice`.
- `bash corpus/lint.sh` is clean.

## Progress (2026-12-14)

Steps 2 and 3 built in 0e144d0 on Node 24.22.3 and npm 11.19.1. Step 1 waits, so the brief stays open.

- **Step 1 is not built.** house-style 1.9.0 is not released: `my-personal-skills` has tags up to `house-style-v1.6.0`,
  its `main` is at 1.7.0 (the copy vendored here), and no branch holds 1.8.0 or 1.9.0. `eslint` 10.17.0 and
  `typescript-eslint` 8.75.0 go in with it, so they wait too. Their 8 moderate findings (`minimatch` 10.2.6 under
  `eslint` 10.9.1, `eslint-plugin-import-x` and `typescript-eslint` 8.72.2) stay until then. They are in the lint tools
  only; nothing in the app or the API loads them.
- **What moved.** `zod` 4.6.2 to 4.6.7 and `happy-dom` 20.14.5 to 21.0.4 as the table says. Inside the lockfile's ranges:
  `ws` 8.21.3 to 8.23.2, `cross-spawn` 7.0.6 to 7.1.2, and `@eslint/config-array` 0.23.5 to 0.23.7 with its own
  `minimatch` 11.0.13 (the brief said 11.0.12; the range takes the newer patch). No source file changed.
- **`npm audit`**: 13 (1 critical, 3 high, 9 moderate) to 8 moderate.
- **Checks.** `npm ci` passes with install scripts still blocked (`strict-allow-scripts`), and `npm run check` passes
  with 1304 tests in 75 files, the same as before. `npm run scenes` changes nothing, and `npm run solstice -- lint` gives
  the same answer as before on all three stored scenes (0 errors, 0 warnings each).
- **A trap on a fresh clone.** The first `npm run check` after `npm ci` failed lint with 18
  `no-unnecessary-type-assertion` errors in tests: lint runs before `typecheck`, the packages had no `dist/` yet, so
  their imports typed as `any`. After one `tsc --build` lint passes with 0 errors. Not caused by this brief.
- **Left to do:** step 1, then `npm audit` at 0 and the checks again.
- **Owner step:** deploy `solstice`. The new `zod` is in the API and in the schema package the web app bundles, so it
  ships with the next deploy; step 1 changes only the lint tools and needs no deploy of its own.
- brief-board was not updated: the `brief-board` command is not installed in this cloud session.

## Outcome (2026-12-14)

Done. Step 1 built in d66b0d3, after the owner pushed house-style 1.9.0 to `my-personal-skills`. Steps 2 and 3 are in
0e144d0 (see Progress above). Every check ran on Node 26.15.0: Task 38 had moved the repo there in the meantime.

- **The sync.** No `house-style-v1.9.0` tag was pushed (the tags still stop at 1.6.0), so the copy was synced from
  `3d9ea48`, the newest commit under `house-style/`. `npm run house-style:sync -- --check` says it is 1.9.0 byte for
  byte and every pin matches. Going from 1.7.0 also brings 1.8.0's `check-base-ui` rule 18.
- **The pins.** `eslint` 10.17.0 and `typescript-eslint` 8.75.0, then `npm update minimatch cross-spawn` as 1.9.0's note
  says. One `minimatch` is left, 11.0.13. `eslint` 10.17 brings `file-entry-cache` 11 and its `cacheable` and `keyv`
  packages, none with an install script.
- **`npm audit`: 0**, from 13. `npm ci` passes with install scripts still blocked.
- **What the newer lint found.** ESLint: nothing new, 0 errors and the same 715 warnings. Rule 18: two errors, both
  `outline-none` beside `focus-visible:outline-2`, the same fault as Task 36. They are in places Task 36 had said to
  leave alone. The fix deleted `outline-none` in:
  - `apps/web/src/components/ui/RadioGroup.tsx` (the theme switch),
  - `apps/web/src/components/ui/ToggleToolbar.tsx` (the plan tools).

  In Chromium, Tab gives `solid`, 2 px, the accent colour, and a click gives `none`. Before the fix it was 2 px with
  style `none`. Shots in [verify/2026-12-14-focus-rings](../../verify/2026-12-14-focus-rings/).
- **A ring that is on but can't be seen.** On the checked radio and the pressed tool, the accent ring sits inside an
  accent fill. Tab lands on exactly those items, so the ring shows only on an unpressed tool reached by the arrow keys.
  The theme switch's arrow keys check as they move, so its ring is never visible. Changing a colour is not a lint fix,
  so it is a todo:
  [the-focus-ring-hides-on-a-filled-radio-or-tool](../../todos/the-focus-ring-hides-on-a-filled-radio-or-tool.md).
- **Checks.** `npm run check` passes with 1304 tests in 75 files, as before. `npm run scenes` changes nothing, and
  `npm run solstice -- lint` gives the same answer on all three scenes.
- **Seen, not changed.** On Node 26 the web tests print `ExperimentalWarning: localStorage is not available because
  --localstorage-file was not provided`. house-style's README says a happy-dom Vitest config needs
  `--no-experimental-webstorage` from Node 25 on. Here the theme tests that use `localStorage` pass without it, so
  nothing changed.
- **Owner step:** deploy `solstice` for the new `zod` and the two rings.
- brief-board was not updated: the `brief-board` command is not installed in this cloud session.
