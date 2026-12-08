# Task 27: Letter keys on a focused closed select stop flying the camera

**Depends on:** nothing.

**Builder:** Sonnet (one context flag and one test).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

From [todos/letter-keys-on-a-focused-select-also-fly.md](../../todos/letter-keys-on-a-focused-select-also-fly.md),
captured 2026-12-02. With a closed Select trigger focused (the scene picker, the shot menu, the View menu), W, A, S,
D, E and Q both move the camera and run the Select's typeahead: pressing E on the focused scene picker called
`setFlyKey("KeyE", true)` and also picked "Elmsgate". `togglesWalk` already skips such a target through
`takesLetters`; `startsFly` does not.

- `apps/web/src/engine/cameraKeys.ts`: `KeyContext` has `editsText`, `takesSpace` and `planOpen`; `startsFly` reads
  them; `togglesWalk` takes `KeyContext & { takesLetters: boolean }`.
- `apps/web/src/ui/cameraKeyRules.ts`: `takesLetters(target)` (a `<select>`, or a role in combobox, listbox, option,
  menu, menuitem*), and `bindCameraKeys`, which builds the context per keydown.

## Decisions

- `takesLetters` joins `KeyContext`, so both rules read the same context; `togglesWalk` takes plain `KeyContext`.
- `startsFly` returns false for the letter codes (KeyW, KeyA, KeyS, KeyD, KeyE, KeyQ) when `takesLetters` is true.
  Space, Ctrl and Shift keep today's rules (Space already defers to `takesSpace`).
- The keyup path is unchanged: a key that never started flying sends a harmless `setFlyKey(code, false)`.

## Files you OWN

- `apps/web/src/engine/cameraKeys.ts`, `apps/web/src/ui/cameraKeyRules.ts`
- `apps/web/test/camera-keys.test.ts`, `apps/web/test/camera-key-rules.test.tsx`
- `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- The Select, Menu and Popover wrappers under `apps/web/src/components/ui/`.

## Steps

1. A failing test first: in `camera-key-rules.test.tsx`, E pressed on a focused `role="combobox"` trigger does not
   call `setFlyKey`; W pressed on the view does.
2. Move `takesLetters` into `KeyContext`, pass it from `bindCameraKeys`, and add the letter rule to `startsFly`; a
   unit case in `camera-keys.test.ts`.
3. `npm run check:fast`, the two test files.

## Acceptance

- [ ] On a focused closed select, W, A, S, D, E and Q do not call `setFlyKey`; Space, Ctrl and Shift behave as before.
- [ ] Every existing camera key test passes unchanged.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout, with the other web changes.
