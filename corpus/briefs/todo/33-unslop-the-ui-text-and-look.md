# Task 33: Unslop Solstice's UI text and look

**Depends on:** 11 (the findings).

**Builder:** Sonnet (string and class edits across about a dozen files, three commits).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so). Apply the `unslop` skill to any text you
write.

## Context

Task 11 (2026-12-01) found what an unslop pass would change, with the reasons, in [ai-tells.md](../../wiki/ai-tells.md);
the Change rows, copied from the source with their file and line, are in
[todos/unslop-the-ui.md](../../todos/unslop-the-ui.md). It waited for the owner's go and the owner calls. Both came on
2026-12-08: the go, and the page's recommendation on all six calls.

Lines in the todo are as of 2026-12-01; find each string by its text, since later work has moved some lines.

## Decisions

- **The 17 text rows** in the todo, as proposed there (em dashes out of messages, the two colon connectors, the two
  passives, "The API refused the save"). Two tests move with them: `apps/web/test/scene-source.test.tsx` (the builder
  warning paragraph) and `apps/api/test/errors.test.ts` (the invalid id message).
- **The 3 look rows**: the dot before "Perspective · 50 mm" goes; the "Context · instanced" divider goes from
  `text-[8.5px]` to `text-[9.5px]`; the Inspector's badge shows `{kind}` with `uppercase` in its classes.
- **Owner call 1, A.** "Scene file", "building" and the bare "Plan" stay in the UI; `glossary.md` notes each plain word
  beside the term it stands for.
- **Owner call 2, A, as its own commit.** The em dashes in the linter messages in `packages/schema/src/lint/rules/`
  become a full stop and a capital, or a comma where the second half is not a sentence, with the tests in
  `packages/schema/test/` that assert on them.
- **Owner call 3, A.** `"API unreachable — downloaded instead"` becomes `"The API is not answering. Downloaded
  instead"`, with `docs/getting-started.md`; the Viewport's `` `${n} model(s) loaded` `` becomes
  `` `${n} ${n === 1 ? "asset" : "assets"} loaded` ``, with `docs/images/shots.md`.
- **Owner calls 4, 5 and 6, A:** the type scale, the two button voices and the glyph icons stay.
- The "Found while reading" items on the page are not in this brief.

## Files you OWN

- `apps/web/src/ui/Toolbar.tsx`, `RenderOverlay.tsx`, `Inspector.tsx`, `SceneDialogs.tsx`, `SceneTree.tsx`,
  `Viewport.tsx`, `plan/ToolBar.tsx`, `apps/web/src/lib/scene-source.ts`, `apps/api/src/features/scenes/errors.ts`
- `packages/schema/src/lint/rules/*.ts`
- the tests that assert on a changed string, `docs/getting-started.md`, `docs/images/shots.md`
- `corpus/todos/unslop-the-ui.md` (promoted), `corpus/wiki/ai-tells.md` (the outcome), `corpus/wiki/glossary.md`,
  `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- `vendor/house-style/`, `README.md` and the screenshots (a retake is not part of this brief).

## Steps

1. The 17 text rows and call 3, with their tests and docs lines; one commit.
2. The 3 look rows; one commit.
3. The linter messages and their tests; one commit.
4. `grep -rn " — " apps/web/src apps/api/src packages/schema/src/lint` shows no em dash left in a message string.

## Acceptance

- [ ] Every Change row and call 3 reads as proposed; the two moved tests pass with the new text.
- [ ] No linter message carries an em dash.
- [ ] `npm run scenes` changes nothing, `planSvg` output is byte-identical, and `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` with the other web changes.
