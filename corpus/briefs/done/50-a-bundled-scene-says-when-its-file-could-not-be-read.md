# Task 50: A bundled scene says when its file could not be read

**Depends on:** 49, which changes the same file.

**Builder:** Sonnet: one more read in `openScene`, one line in the store, and their tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

When the file of a bundled scene is broken on disk, the page opens the copy it was built with and says nothing.
"Reload from
disk" does the same, so a person thinks they see the file.

Two causes, both read in the code and not run:

- The API leaves a file that holds no valid scene out of its list (`reindex`,
  `apps/api/src/features/scenes/index-db.ts:86-105`).
  The page then has only its bundled entry, and `openScene` (`apps/web/src/lib/scene-source.ts:47-82`) asks the API
only for
  entries that came from the API.
- The sentence for this case exists: "The API did not return greenhollow.scene.json. Opened the bundled copy"
  (`apps/web/src/lib/scene-source.ts:66`). Nobody can read it. `loadDocument` (`apps/web/src/state/store.ts:194-216`)
runs in the
  same moment and replaces the text with "Greenhollow loaded", without clearing `alert`, so that line shows in red.

## Decisions

All settled. None is open.

- **While the API answers, `openScene` asks it for a bundled scene too.** The list is made when the API starts, so it
  can be
  older than the file.
- **A file that reads well is opened,** with its version. That is a file somebody repaired after the API started.
- **A 404 opens the bundled copy without a word, as today.** Such a scene has no file, and nothing is wrong.
- **Every other answer opens the bundled copy with the sentence above.** It is the app's own sentence for this case,
  so no new
  words are needed.
- **`loadDocument` clears `alert`, and the sentence is set after it.** Then the sentence is the last thing said, and a
  plain
  "loaded" is never red.
- **The line "16 assets loaded" doesn't replace an alert** (`apps/web/src/ui/Viewport.tsx:328-329`). It comes a moment
  after
  every opened scene and would take the sentence away.
- **The API stays as it is.** What the picker shows for a broken file that has no bundled copy is
  51.
- **Stored data stays as it is:** the broken file is read and never written. The next Save still opens the "changed on
  disk"
  dialog.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/test/scene-source.test.tsx`
- `apps/web/src/state/store.ts` (`loadDocument` only), `apps/web/src/ui/Viewport.tsx` (the line about the assets only)
- `corpus/wiki/drawing.md` (the section "New house, and scenes from the API")

## Files you must NOT touch

- `apps/api`, `apps/web/src/lib/api.ts`, `apps/web/src/ui/SceneDialogs.tsx`

## What to do

1. Write the tests with `fakeApi`, whose files can already be `unreadable`, and a list that leaves such a file out, as
   the API
   does: a broken file, a file that isn't there, a file repaired since, and "Reload from disk" on a broken one. Read
the text
   of the footer in `apps/web/src/App.tsx`, not the store, or the hidden sentence passes.
2. Make the changes.
3. Try it on a copy of the repo with the built API and a scene file cut in half.

## Acceptance

- With a broken `scenes/greenhollow.scene.json` on a copy, the page opens Greenhollow and the footer says that the API
  didn't
  return the file and the bundled copy was opened. The sentence is still there after the models have loaded.
- The file is mended while the API runs, and the page is reloaded: it shows the file.
- With no such file, the page opens the bundled copy and the footer says "Greenhollow loaded", as today.
- On the copy, every scene file is byte for byte the same before and after.
- The tests that were in `apps/web/test/scene-source.test.tsx` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 50). `openScene` asks the API for a bundled scene while the API answers, and sets the
sentence after `loadDocument`, which now clears `alert`. The line about loaded assets in `Viewport.tsx` leaves an alert
alone.

- Eight tests in `scene-source.test.tsx`, which render the whole editor and read its footer: a 400, 422, 500 and 502 for
  the file, no file, a file mended since, "Reload from disk" on a broken one, and a plain "loaded" after an alert. Seven
  failed on the old code; the one with no file is as it was.
- Each rule broken once: the API asked only for what it lists (6 red), a 404 reported too (1), the sentence set before
  the document (5), `loadDocument` keeping the alert (1), the assets line replacing it (4).
- Run on a copy, a built page and the built API, in headless Chromium with WebGL off. The page loads the models there
  too, for their sizes:

| Step | The API's answer | Footer, last line | Models |
| --- | --- | --- | --- |
| `greenhollow.scene.json` cut in half | 400 | The API did not return greenhollow.scene.json. Opened the bundled copy | 16 |
| An edit and Save | 400 | Not saved. … changed on disk since it was opened, with the dialog | |
| Reload from disk | 400 | The API did not return greenhollow.scene.json. Opened the bundled copy | |
| File mended while the API runs, page reloaded | 200 | Mended loaded, then 16 assets loaded | 16 |
| No such file | 404 | Greenhollow loaded, then 16 assets loaded | 16 |

- The cut file has the same checksum before and after every step, and the other scene files too.
- A bundled scene whose file the API returns and this page can't parse opens its copy with the same sentence. Before, it
  was a load error. A scene with no bundled copy still gets the load error.
- Left: under `npm run dev` the bundled copy is the file itself, so a file that isn't JSON stops the page from loading
  at all, before the API is asked. Seen on the copy; it was so before.
