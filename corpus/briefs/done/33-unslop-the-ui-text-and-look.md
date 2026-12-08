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

## Outcome (2026-12-08)

Built as specified, in three commits (`7e9b715`, `69fba91`, `653109e`). `brief-board` is not installed in the cloud
session this was built in, so nothing went on the board.

- **Step 1, the words.** The 17 rows read as proposed, found by text (most lines had moved). Call 3 A: `scene-source.ts`
  says "The API is not answering. Downloaded instead" and `docs/getting-started.md` quotes it; the Viewport says
  `` `${n} ${n === 1 ? "asset" : "assets"} loaded` `` and `docs/images/shots.md` waits for "15 assets loaded". The two
  tests moved (`scene-source.test.tsx`, `errors.test.ts`); `store.test.ts`'s own sample status became "12 assets
  loaded" to match, though it never read the Viewport's string.
- **Step 2, the look.** The HUD dot is gone, the divider is `text-[9.5px]`, and the badge is `{kind}` with `uppercase`.
  Before and after, cropped to the four details at 2x, in
  [verify/2026-12-08-unslop](../../verify/2026-12-08-unslop/).
- **Step 3, the linter.** All 31 messages lost their em dash: a full stop and a capital, or a comma for the scatter
  budget (twice) and the opening margins (twice). Two needed rewording rather than punctuation: "cannot verify it covers
  anything" had no subject, so both roof plate messages end "What it covers cannot be checked"; the overhang message
  chained two dashes and now reads "Its footprint spans x …, z …, but the N wall(s) beneath it span x …, z …". Eight
  assertions in `packages/schema/test/lint.test.ts` moved; the 250 schema tests pass.
- **Step 4.** `grep -rn " — " apps/web/src apps/api/src packages/schema/src/lint` finds four em dashes, all in code
  comments (`Viewport.tsx` twice, `PathTracer.ts` twice), none in a message.
- **Call 1 A.** `glossary.md` notes "scene file" and "house" under Scene document, "building" under Structure and the
  "Plan" button under the word with three meanings.
- **Not done.** The page's "Found while reading" items, as the brief said. `wall(s)` in the overhang message keeps its
  hedged plural, like `error(s)` in `App.tsx`.
