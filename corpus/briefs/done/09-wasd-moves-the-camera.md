# Task 09: WASD moves the camera

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-11-29 the owner asked for WASD control of the camera in Solstice. Today the viewport has only three.js's
`OrbitControls` (`apps/web/src/engine/SandboxEngine.ts:116`): drag to orbit, right-drag to pan, wheel to zoom. No key
moves the camera. The app's keys today are undo/redo (`ui/useUndoKeys.ts`), Escape, Enter, Delete and Backspace in the
plan tools, and the scene tree's arrows, Home and End, so W, A, S, D, Q and E are free.

## Decisions

All settled. None of them is open.

- **The keys:** W and S move forward and back along the view direction, flattened onto the ground plane. A and D
  strafe. E moves up and Q moves down. Holding Shift moves three times faster. These are the usual fly keys of 3D
  editors and games.
- **The camera and the orbit target move together**, so orbiting after a walk turns around the new spot.
- **The speed scales with the distance to the orbit target**, so a step feels the same zoomed in and out, and it uses
  the frame's delta time, not a fixed step per frame.
- **Held keys move continuously**, from the render loop. A key released, a window blur or a lost focus stops the move.
- **Keys are ignored** while a text field has focus (the plan tools' `editsText` check), while the plan view is open,
  and with Ctrl, Alt or Meta held (Ctrl+Z stays undo).
- Nothing is saved: the camera's place is not part of the scene document.

## Files you OWN

- `apps/web/src/engine/SandboxEngine.ts` and a new key-movement module beside it, with tests for the pure part (key set
  and delta to a movement vector)
- `apps/web/src/ui/Viewport.tsx`, if the listener is wired there
- the help or shortcut text the app shows, if it has one
- `corpus/` pages for this brief: the outcome, `log.md`, a line in the wiki page on the web app's controls

## Files you must NOT touch

- `packages/*`, the API, the scene files.

## Steps

1. The movement module and its tests.
2. Wire it into the engine's frame loop and the viewport's key events.
3. Try it by hand in the dev app: walk a scene, orbit, walk again, type in a field (nothing moves), press Ctrl+Z.

## Acceptance

- [ ] The tests cover each key, Shift, two keys at once, the distance scaling and the ignored cases.
- [ ] In the dev app, WASD, Q/E and Shift move the camera smoothly, and orbiting still works around the moved target.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-11-29 (owner): "add wasd control in solstice for the camera". Q/E, Shift, the moving target and the
  distance scaling are the controller's calls, after how 3D editors do it.

## Outcome

Built 2026-11-30. `engine/cameraKeys.ts` holds the pure move (`flyDelta`, `startsFly`), `SandboxEngine` applies it in
its frame loop and moves the orbit target with the camera, and `Viewport` binds the window key events. Tests are in
`apps/web/test/camera-keys.test.ts`. The app has no help text, so none was edited.

- **Commits:** 75bda71 "Fly the viewport camera with WASD, Q/E and Shift", then the closeout commit.
- **Checks run:** `npm run check` exits 0 (all twelve steps ok). `npx vitest run apps/web/test/camera-keys.test.ts`:
  15 passed.
- **Checks skipped:** brief-board (not reachable from the build machine; the guide's board-down case). No pixel or
  camera-state read of the orbit target: the engine is not exposed on `window`, so the orbit-after-walk check compared
  canvas screenshots.
- **Owner steps:** `node cli.ts solstice deploy` from the vps-deploy checkout. Try W, A, S, D, Q, E and Shift in the
  viewport on a real GPU once, then orbit and confirm it turns about the new spot.

Browser check (headless Chromium, SwiftShader WebGL2, dev server and API): W, Shift+D and E each changed the view;
a drag-orbit and a second walk each changed it; W, D with Ctrl, Ctrl+Z, and W while the plan was open left it as it
was; W held in the New house name field left it as it was; a window blur stopped a held W. A key held through a
blur is dropped, so the user presses it again.
