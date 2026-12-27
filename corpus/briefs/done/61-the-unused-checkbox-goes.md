# Task 61: The checkbox that no screen uses is gone

**Depends on:** none.

**Builder:** Sonnet: one file goes and two test files follow.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

`apps/web/src/components/ui/Checkbox.tsx` has no user in the app since brief 56 moved Context and Colliders into the
View menu. Only two test files still import it. Unused code gets kept up for nothing.

Checked today: the only imports are `apps/web/test/controls.test.tsx:5` and
`apps/web/test/camera-key-rules.test.tsx:4`. The menu's boxes are `MenuCheckbox` in
`apps/web/src/components/ui/Menu.tsx`, which doesn't use it.

## Decisions

All settled. None is open.

- **The file goes, and so do its two tests** in `apps/web/test/controls.test.tsx`: they test only that file.
- **The camera's key rules stay as they are.** `apps/web/src/ui/cameraKeyRules.ts` knows the role `checkbox`, and that
  stays right for any checkbox that comes later. Its test takes a plain element with that role, the name "Colliders"
  and a tab stop in place of the wrapper, and every assertion stays.
- **`corpus/wiki/ai-tells.md` keeps its row** about the check mark: it is the record of a pass that is over.

## Files you OWN

- `apps/web/src/components/ui/Checkbox.tsx` (removed), `apps/web/test/controls.test.tsx`,
  `apps/web/test/camera-key-rules.test.tsx`
- `corpus/wiki/decisions-web.md` (the words "`Checkbox` (unused since 2026-12-25) and" in the list of wrappers)

## Files you must NOT touch

- `apps/web/src/components/ui/Menu.tsx`, `apps/web/src/ui/cameraKeyRules.ts`

## What to do

1. Search for `Checkbox` in `apps` once more. If a screen uses it by then, stop and say so.
2. Remove the file and its two tests, change the other test's element, and correct the wiki's line.

## Acceptance

- `apps/web` has no import of the removed file.
- `apps/web/test/view-menu.test.tsx` passes unchanged.
- With the role `checkbox` taken out of the camera's key rules for a moment, the changed test fails. The rule is back
  afterwards.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 61). `apps/web/src/components/ui/Checkbox.tsx` is gone, with its two tests in
`apps/web/test/controls.test.tsx`. A search before the change found no screen that used it.

- `apps/web/test/camera-key-rules.test.tsx` takes a plain element with the role `checkbox`, the name "Colliders" and a
  tab stop. Every assertion stayed.
- With `checkbox` taken out of `SPACE_ROLES` in `apps/web/src/ui/cameraKeyRules.ts`, two of its tests failed: the one
  about every control in the chrome, and the one that leaves Space alone on a focused control. The role is back.
- `apps/web/test/view-menu.test.tsx` passes unchanged.
- The full `npm run check` comes once for tasks 58 to 64, after the last of them. Its result is at the end of
  [task 58](58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).
