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
