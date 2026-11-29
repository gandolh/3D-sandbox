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
