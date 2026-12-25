# Task 51: A scene file that cannot be read stays in the picker

**Drawing:** design/51-a-scene-file-that-cannot-be-read-stays-in-the-picker/, approved 2026-12-25. Where a number here
and the drawing differ, the drawing wins.

**Depends on:** 50, which changes how a scene is opened.

**Builder:** Sonnet: one more field in one reply and one more kind of row in the picker, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A house drawn in Solstice disappears from the scene picker when its file can't be read, for example after a bad edit
by hand.
Nothing says why, and it looks as if the house was deleted.

`reindex` (`apps/api/src/features/scenes/index-db.ts:86-105`) reports such a file as failed, but only the answer of
`POST /api/reindex` carries that. `GET /api/scenes` (`apps/api/src/features/scenes/routes.ts:24-28`) lists the good
ones. A
bundled scene keeps its bundled entry; a drawn one has nothing else. Read in the code by the builder of brief 45, not
run.

## To draw first

The scene picker, open, at 1280 x 800 in both themes, with the three bundled scenes and one drawn house whose file
can't be
read. The house keeps its row: its file name, then "· cannot be read" where a drawn house has "· drawn" today. The row
is
dimmed and can't be picked. Beside it, the picker as it is today, without the row.

## Decisions

All settled. None is open.

- **The row can't be picked.** Opening it would leave an empty editor, because there is no copy to fall back on.
- **`GET /api/scenes` gets a second list, `unreadable`, with the ids alone.** The scenes stay in `scenes` with the
  same fields,
  so an older page reads the answer as before.
- **The index remembers the ids that failed at the last scan.** A write or a delete of that id takes it out.
- **A bundled scene keeps its one row and can be picked,** also when its file is broken: its copy opens and says so.
- **The fault's cause isn't sent.** `npm run solstice -- lint` on the file says it, and the reply stays small.
- **Stored data stays as it is:** a broken file is never changed or removed, and the index is a derived file that is
  rebuilt at
  every start.

## Files you OWN

- `apps/api/src/features/scenes/index-db.ts`, `apps/api/src/features/scenes/routes.ts`,
  `apps/api/src/features/scenes/schemas.ts`, `apps/api/test/api.test.ts`, `apps/api/test/replies.test.ts`
- `apps/web/src/lib/api.ts`, `apps/web/src/lib/scene-source.ts` (`refreshScenes` only), `apps/web/src/state/store.ts`
  (`SceneEntry` only), `apps/web/src/ui/Toolbar.tsx` (the picker only), `apps/web/src/components/ui/Select.tsx`
- `apps/web/test/scene-source.test.tsx`, `apps/web/test/select.test.tsx`
- `corpus/wiki/decisions-api.md`, `corpus/wiki/drawing.md`

## Files you must NOT touch

- `apps/api/src/features/scenes/files.ts`, `apps/api/src/plugins/errors.ts`, `scenes/`

## What to do

1. The API with its tests: a folder with one good and one broken file, then the broken one written over through the
   API and
   gone from the list.
2. The page with its tests: the row, that it can't be picked, and an answer without the new list.
3. The docs, and a run on a copy with a broken drawn house.

## Acceptance

- The built page or window is captured beside the pictures in
  `design/51-a-scene-file-that-cannot-be-read-stays-in-the-picker/`, and the outcome names every difference.
- The picker looks like the approved drawing in both themes.
- The row can't be picked with the mouse or the keyboard, and the open scene stays open.
- An answer without `unreadable` gives the picker of today.
- On the copy, the broken file is byte for byte the same before and after.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 51). `SceneIndex` keeps the ids that a scan could not read, `GET /api/scenes` sends them
as `unreadable`, `refreshScenes` puts them after the scenes, and `SelectItem` has a `disabled`.

- Sixteen new tests: six in `api.test.ts`, one in `replies.test.ts`, eight in `scene-source.test.tsx`, which render the
  whole editor, and one in `select.test.tsx`. Three kinds of file: broken JSON, an empty one and one of schema version
  99. Thirteen failed on the old code. The other three guard what stays: an answer without the new list, and a
  letter typed on the open and on the closed picker.
- Each rule broken once: a write leaves the id in the list (1 red), a delete does (1), a scan keeps the ids of the one
  before (1), a scan forgets what failed (6), a scan removes the file (4), a scan writes over it (1), the row can be
  picked (7), the row says nothing (3), a bundled scene gets a second row (1), an answer without the list breaks the
  picker (1), the ids don't reach the picker (5).
- Seen in headless Chromium, on a built page with the built API and a folder of its own, at 1280 x 800 in both themes: a
  click on the row, End and Enter, and L on the closed picker leave Greenhollow open, and the page never asks for the
  file. The six files of the folder have the same checksums and times before and after.
- Differences from the drawing. The API sorts the scenes by name, so Elmsgate stands above Greenhollow; the drawing has the
  bundled order. "New house" breaks over two lines, and the picker stands 2 px further right, until task 56. The popup,
  its rows, the words and the dimming are the same.
- Different from the brief: the broken file can't be written over through the API. `PUT` answers 400 or 422 for it, and
  `POST` 409, as before, so the test mends the file by hand, saves it through the API and then reads the
  list.
- `npm run check` ran once for this batch, after its last code change. Its result is in the outcome of the last brief.
