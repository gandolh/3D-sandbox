# Task 10: A View menu: Current, No roofs, Blueprint

**Depends on:** nothing (09 can land before or after).

**Builder:** Opus (materials and linework in the three.js scene).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-11-29 the owner asked for "a mode dropdown to switch between different mode of previews? Like blue print, rooms
without roof, or current". Today the viewport has one look. The geometry package already names what a mode needs to
find: each roof is attached as `roof:<id>` (`packages/geometry/src/index.ts:253-255`), and `packages/drawing/` holds the
plan view's linework style (`linework.ts`, `style.ts`).

## Decisions

All settled. None of them is open.

- **One dropdown in the toolbar, labelled View**, with three choices: **Current** (today's look, the default), **No
  roofs** and **Blueprint**. It uses the Select wrapper from `components/ui`, like the toolbar's other menus.
- **No roofs** hides every mesh named `roof:*` and changes nothing else, so you can look down into the rooms.
- **Blueprint** is the classic look: a deep blue ground, flat fills a step lighter than the ground, and white linework
  from the model's edges (`EdgesGeometry` at about 30°). No lights, shadows, textures or environment map. Use the
  drawing package's line weights where they fit, so the 3D blueprint reads like the plan view.
- **The mode is a view setting, not scene data.** It is never written into the scene document. It is kept in the store
  and in `localStorage` under Solstice's own key, like the colour mode (brief 08).
- **Renders ignore it.** The render queue renders the scene as saved; the mode only changes the live viewport.
- **Switching back restores everything exactly.** The original materials come back, and the edge geometries and
  blueprint materials are disposed, so switching modes many times doesn't grow GPU memory.

## Files you OWN

- `apps/web/src/engine/SandboxEngine.ts` and a new view-mode module beside it, with tests
- `apps/web/src/ui/Toolbar.tsx`, `apps/web/src/state/store.ts` (the mode and its persistence)
- `corpus/` pages for this brief: the outcome, `log.md`, a line in the wiki page on the web app's controls

## Files you must NOT touch

- `packages/geometry`, `packages/schema`, the scene files, the API, the render queue.

## Steps

1. The store field, its saved key and the dropdown.
2. No roofs.
3. Blueprint, with the dispose path.
4. Screenshots of one scene in each mode at 1280x800, into the brief's verify folder.
5. Switch modes 50 times in the dev app and compare `renderer.info.memory` before and after.

## Acceptance

- [ ] The three modes work on all three scenes, and each shot is in the verify folder.
- [ ] After 50 switches, `renderer.info.memory` (geometries, textures) is back where it started.
- [ ] A reload keeps the chosen mode; a saved scene file doesn't change when the mode does (`git diff` on `scenes/` is
      empty after the walk).
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the three shots and say if Blueprint reads right.
- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-11-29 (owner): a dropdown with blueprint, rooms without roof and the current look. The look of Blueprint,
  the saved key and renders ignoring the mode are the controller's calls.

## Outcome

Built 2026-11-30. `engine/viewMode.ts` holds the modes and `ViewModeLayer`, which applies one to a generated scene and
undoes it exactly; `SandboxEngine.setViewMode` drives it and hides the lights and sky for a blueprint, and
`startRender` builds its scene in the saved look (`inSavedLook`). The store keeps the mode under `solstice.viewMode`;
the toolbar's View `Select` picks it; `Viewport` hands it to the engine. A click now skips hidden objects, so with No
roofs it reaches the room under a roof. Tests: `apps/web/test/view-mode.test.ts` (the layer on all three scenes, 50
switches, the impostor silhouette) and `apps/web/test/view-menu.test.tsx` (the menu, the key, a reload, blocked storage,
the document left alone). The calls are in [decisions-web.md](../../wiki/decisions-web.md), "The View menu".

- **Commits:** cb0731e "Draw the viewport as it is, without its roofs, or as a blueprint", then the closeout commit.
- **Checks run:** `npm run check` exits 0 (all twelve steps ok, 839 tests). `npx vitest run` on the two new test files:
  15 and 6 passed. Browser walk (headless Chromium, SwiftShader WebGL2, dev server and API): each mode on each scene,
  50 switches with `renderer.info.memory` back where it started, a reload, a pick through a hidden roof, `git diff` on
  `scenes/` empty.
- **Checks skipped:** brief-board (not reachable from the build machine; the guide's board-down case). No path-traced
  render was attempted: [running-on-a-gpu.md](../../wiki/running-on-a-gpu.md) records that a software GL does not finish
  one, so "renders ignore it" rests on `inSavedLook` and the layer's tests, not on a rendered image.
  The shots, one per scene and mode at 1280x800, are in [verify/2026-11-30-view-modes](../../verify/2026-11-30-view-modes/).
- **Owner steps:** look at the shots and say whether Blueprint reads right; `node cli.ts solstice deploy` from the
  vps-deploy checkout.

Measured in the dev app on Greenhollow: `renderer.info.memory` read 62 geometries and 4 textures before the 50 switches
(214 GL buffers, 12 GL textures, 9 programs), 116 geometries in a blueprint, and the same five numbers after the 50th
switch back to Current. All three scenes: No roofs hid every roof (4, 1 and 1) and nothing else; Blueprint swapped
every material (61, 32 and 18 meshes) and drew 56, 31 and 17 edge sets on a `#153b6b` ground. A click on Greenhollow's
roof selected `roof-house` in Current and `W-03` in No roofs. After picking Blueprint and reloading, the menu read
Blueprint and the ground was blue. No shader error in the console (the impostor silhouette compiled).

The View control is a `Select`, as the brief says and the owner asked ("a dropdown"), against the base-ui skill's rule
16, which makes a view mode kept on the device a `RadioGroup`. `Viewport.tsx` changed too (one effect), though the brief
did not list it: it is where the store feeds the engine. The toolbar was already at its limit at 1280 px (natural width
1261 to 1310 px); View adds 116 px, so at 1280 "Render all" wraps and clips. Recorded under Open in
[status.md](../../wiki/status.md).
