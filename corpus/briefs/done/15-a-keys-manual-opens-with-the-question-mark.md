# Task 15: A keys manual opens with the question mark

**Depends on:** 13 and 14 (it lists their keys).

**Builder:** Sonnet (one dialog and one button on one screen).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so). Read the `base-ui` skill.

## Context

On 2026-12-02 the owner wrote: "There should be a help modal with all the commands shortly. no narative, just what each
key does like a manual."

The app has no help or shortcut text today ([decisions-web.md](../../wiki/decisions-web.md) says so under the fly keys).
Its keys and gestures live in these files, which the manual must match:

- the 3D view: `apps/web/src/engine/cameraKeys.ts`, `engine/SandboxEngine.ts` and `ui/Viewport.tsx` (after tasks 13 and
  14: WASD, Space, Ctrl, E, Q, Shift, G, left-drag, right-drag, wheel, click, touch);
- everywhere: `ui/useUndoKeys.ts` (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y), `ui/RenderOverlay.tsx` (Escape stops a render);
- the plan view: `ui/plan/PlanSurface.tsx` (Space+drag and middle-drag pan, wheel zoom), `ui/plan/useWallTool.tsx`
  (Escape, Enter, Shift, typed length and bearing with Tab), `ui/plan/useSelectTool.tsx` (Delete, Backspace),
  `ui/plan/useAreaTools.tsx` and `ui/plan/useOpeningTool.tsx` (Escape, Enter);
- the scene tree: `ui/SceneTree.tsx` (arrow keys, Home, End).

The toolbar is already wider than a 1280 px window ([status.md](../../wiki/status.md), Open), so the manual's button
does not go there.

## Decisions

All settled. None of them is open.

- **`?` opens the manual**, read from `KeyboardEvent.key === "?"` so it is the question mark wherever the layout puts
  it; this is the convention of GitHub, Gmail and YouTube. It is ignored in a text field and while another dialog is
  open, and works in both the 3D view and the plan.
- **A visible button opens it too:** a small "Keys" button in the viewport's bottom-right corner, styled like the corner
  HUD chips, with `aria-keyshortcuts="?"`. The plan view gets the same button in the same corner.
- **It is the `Dialog` wrapper**, titled "Keys", closed by Escape, the close control or a click outside. No footer.
- **The content is a manual, no prose.** A table per area: "3D view", "Walk mode" (only the keys that differ), "Plan
  view", "Scene tree", "Everywhere". Each row is the key or gesture in a `<kbd>` and what it does in a few words
  ("Move forward", "Up", "Down", "Faster", "Gravity on or off", "Turn the view", "Pan", "Select", "Undo", "Stop the
  render"). No introduction, no tips, no sentences. The rows live in one data module beside the dialog, so a key added
  later is one line.
- **One factual note is allowed**, as a row and not a sentence: "Ctrl+W" with "Closes the browser tab", under the 3D
  view, because Ctrl is now a movement key.
- **Width:** the dialog widens to fit two columns of tables on a desktop and stacks them on a phone, with no horizontal
  scroll at 390 px.
- Update [decisions-web.md](../../wiki/decisions-web.md): the sentence "The app has no help or shortcut text" goes, and
  a short "The keys manual" section says where the rows live and that a new key needs a row.

## Files you OWN

- a new `apps/web/src/ui/KeysManual.tsx` and its rows module (for example `ui/keys.ts`)
- `apps/web/src/ui/Viewport.tsx` and `apps/web/src/ui/PlanView.tsx` (the button), `apps/web/src/state/store.ts` (only if
  the open state belongs there, as `dialog` does for the scene dialogs)
- a new `apps/web/test/keys-manual.test.tsx`
- `corpus/` pages for this task: the outcome, `log.md`, [decisions-web.md](../../wiki/decisions-web.md)

## Files you must NOT touch

- the engine, the plan tools' behaviour, `packages/*`, the scene files.

## Steps

1. The rows module, checked against each file listed in Context.
2. The dialog, the `?` key and the two buttons.
3. The test: `?` opens it, Escape closes it, `?` in a text field does not open it, the button opens it, every area's
   table is there and has a row for Space, Ctrl, G and Ctrl+Z.
4. Shots of the open manual at 1280x800 (light) and 390x844 (dark) into `corpus/verify/2026-12-02-keys/`.

## Acceptance

- [ ] `npx vitest run apps/web/test/keys-manual.test.tsx` passes.
- [ ] Every key the listed files handle has a row, and no row names a key the app does not handle.
- [ ] The manual has no sentence longer than a row's few words.
- [ ] `npm run check` exits 0 (`check:conventions` includes `check-base-ui`).

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-12-02 (owner): a help modal listing what each key does, like a manual, no narrative. The `?` key, the
  "Keys" button in the viewport corner and the Ctrl+W row are the controller's calls.

## Outcome (2026-12-02)

Built as specified. `?` or the "Keys" button (3D view and plan, bottom-right) opens the `Dialog` titled "Keys" (store
`dialog` kind `keys`); rows live in `apps/web/src/ui/keys.ts`; test `apps/web/test/keys-manual.test.tsx`. Rows were
checked against `cameraKeys.ts`, `firstPersonControls.ts`, `cameraKeyRules.ts`, the plan tools, `SceneTree.tsx`,
`useUndoKeys.ts` and `RenderOverlay.tsx`. Walk mode lists E and Q as "No effect" because `walkDelta` ignores them.
`?` is also ignored on a focused select, as G is. Shots in `corpus/verify/2026-12-02-keys/`; at 390 px the 3D view is
0 px wide (status.md, Open), so its Keys button is out of reach and the manual was opened with `?`; the dialog does not
scroll sideways there (scrollWidth equals clientWidth). Found, not fixed:
[todos/letter-keys-on-a-focused-select-also-fly.md](../../todos/letter-keys-on-a-focused-select-also-fly.md).
