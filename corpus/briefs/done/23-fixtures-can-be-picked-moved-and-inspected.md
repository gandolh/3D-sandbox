# Task 23: Fixtures can be picked, moved and inspected in the editor

**Depends on:** 20 (fixtures exist in the schema and the generator).

**Builder:** Sonnet (one entity kind added to the editor's existing paths).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so). Read the `base-ui` skill.

## Context

Task 20 adds fitted fixtures (kitchen units, wardrobes, beds, sanitary ware, rugs) to the scene document, drawn as
meshes named `fixture:<id>`, for the owner's ask of 2026-12-02 to decorate the interiors "like an interior designer".
It leaves the editor's side out. Today a click reads the id after the colon (`SandboxEngine.onPointerDown`), the store
selects it, and the editor resolves ids with `findEntity` in `apps/web/src/lib/entities.ts`, which knows walls,
openings, rooms, slabs, roofs and placements. A fixture's id finds nothing: the Inspector shows no entity, and a gizmo
drag is refused with "Nothing named … to move" (`Viewport.tsx`, `onTranslate`). The scene tree
(`apps/web/src/ui/SceneTree.tsx`) lists levels, walls, runs, placements and the rest, but not fixtures.

## Decisions

All settled. None of them is open.

- **`findEntity` returns a `fixture` kind**, and `translateEntity` moves a fixture's x and z by the drag, as it moves a
  placement (`translatePlacement`). One undo step per drag, as for placements.
- **The scene tree lists fixtures** in a "Fixtures" group after the placements, each row its id with a glyph for the
  kind, selectable like the other rows.
- **The Inspector shows a fixture read-only:** its id, kind, size (width × depth × height in metres, the defaults filled
  in) and materials, as plain text in the existing panel style. Editing sizes, kind or materials in the browser is not
  part of this task.
- **The plan view is unchanged**: it draws no fixtures, as it draws no placements.

## Files you OWN

- `apps/web/src/lib/entities.ts`, `apps/web/src/ui/SceneTree.tsx`, `apps/web/src/ui/Inspector.tsx`
- tests beside the existing ones for entities, the scene tree and the Inspector (`apps/web/test/`)
- `corpus/` pages for this task: the outcome, `log.md`, a line in [decisions-web.md](../../wiki/decisions-web.md)

## Files you must NOT touch

- `packages/*`, the engine, the plan view, the scene files.

## Steps

1. `findEntity` and `translateEntity` for fixtures, with tests.
2. The tree group and the Inspector's read-only section, with tests that select by role and name.
3. In the dev app on a scene with fixtures (Greenhollow after task 21, or a throwaway): click a worktop, read the
   Inspector, drag it with the gizmo, undo. Shots at 1280x800 (light) and 390x844 (dark) into
   `corpus/verify/2026-12-02-fixture-editor/`.

## Acceptance

- [ ] A click on a fixture selects it and the Inspector shows its id, kind and size.
- [ ] A gizmo drag moves it and one Ctrl+Z puts it back.
- [ ] The scene tree lists every fixture under "Fixtures".
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.

## Owner decisions

- Not asked separately; it completes task 20 for the owner's interior ask of 2026-12-02. The read-only Inspector and the
  tree group are the controller's calls.

## Outcome (2026-12-04)

Built as written. The corpus note went into [decisions-interiors.md](../../wiki/decisions-interiors.md) instead of `decisions-web.md`, which is at the 200-line page limit. `Viewport.tsx` and the engine needed no change. Shots in `corpus/verify/2026-12-02-fixture-editor/`; the phone-width shot shows the tree and Inspector only, because the app has no phone layout yet (status.md).
