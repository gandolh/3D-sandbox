# Task 43: A misspelled time zone is refused by the schema

**Depends on:** none.

**Builder:** Sonnet: one rule and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

A scene names its time zone, and the sun is drawn from it. A name that doesn't exist is reported with the scene's
other mistakes.

`packages/schema/src/document.ts:253` takes any text that isn't empty. `"Europe/Bucurest"` therefore loads and lints
clean, and then `packages/solar/src/timezone.ts:2` throws `RangeError` while the editor draws. Scenes are written by
hand, so this is an ordinary slip.

## Decisions

All settled. None is open.

- **The schema tries `new Intl.DateTimeFormat("en-US", { timeZone })`** and refuses the name if that throws. The
  message holds the name and an example.
- **No list of zones in the repo.** The browser and Node know them.

## Files you OWN

- `packages/schema/src/document.ts` and its test

## Files you must NOT touch

- `packages/solar/`

## What to do

1. Add the rule, and test a right name, a wrong one and `UTC`.
2. Validate every scene in the repo.

## Acceptance

- The wrong name is refused with its path, and every scene in the repo still loads.
- `npm run check` exits 0. Deploy step: `solstice`, `all`, the owner's.

## Outcome (2026-12-22)

Built in the commit ending (brief 43). `Site.timezone` is refused when `Intl.DateTimeFormat` throws on it, at `site.timezone`, with the name and `Europe/Bucharest` as the example. The repo has four scene files, the three in `scenes/` and the lint fixture in `packages/scene-tools`, and all four validate (the fixture still fails the linter on its own deliberate fault). `npm run check` passes: 1322 tests in 76 files.
