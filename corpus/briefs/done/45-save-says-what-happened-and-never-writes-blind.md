# Task 45: Save says what happened and never writes blind

**Depends on:** [task 44](44-a-changed-scene-file-leaves-the-open-scene-alone.md). Build that one first: today the page empties after a Save, so these changes can't be tried in a
browser.

**Builder:** Opus: four related cases in one small file, where a wrong order loses somebody's edits.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

Save can overwrite a file it never looked at, report a conflict with itself, and drop the download it promises when
the API is stopped. All four cases are in `apps/web/src/lib/scene-source.ts` and `apps/web/src/lib/api.ts`.

1. **A stopped API.** `docs/getting-started.md` says Save then downloads the file and the status line says "The API is
   not answering. Downloaded instead". Under `npm run dev` that can't happen. The browser talks to Vite's proxy, the
   proxy answers 502, and `saveScene` (`api.ts:70-86`) treats every answer as the API's own. The page says "The API
   refused the save (502)" and downloads nothing. New house takes the same path when the API stops after the page
   loaded. The listing already counts such an answer as a stopped API (`corpus/wiki/drawing.md`).
2. **A file that was never read.** If the API did not answer when the page loaded, the bundled copy opens and
   `sceneMtime` is null. `saveScene` then sends no `x-scene-mtime`, so the API checks nothing. When the API has
   started since, the first Save replaces whatever is on disk. In a test a title changed by hand was lost and the page
   said "Saved".
3. **Two presses.** Nothing stops a second Save while the first is on its way. Both carry the same version, the first
   one changes it, and the API refuses the second. A double click on Save did it 5 times out of 6 in Chromium. The
   page then says "The file changed on disk" about its own save, and the highlighted button is "Reload from disk",
   which drops later edits.
4. **An answer that comes late.** When a refused save ends after another scene was opened, the same dialog opens and
   offers to reload the new scene (`scene-source.ts:110-113`). The `saved` case already checks `loadId`.

## Decisions

All settled. None is open.

- **A 502, 503 or 504 means the API is not answering**, in `saveScene` and in `createScene`. The API never sends these
  itself: its own failures are a 500 with a JSON body. Save downloads the file and says so. New house says "The API is
  not answering, so nothing was created", which exists already.
- **Saves run one at a time.** A Save pressed while another is on its way waits for it. It then writes again only if
  the document changed since, with the version the first one brought back.
- **A Save without a version reads first.** It asks for the scene list again and then for the file. If the file holds
  the same scene as `savedDocument`, both in canonical form (`serializeScene`), Save goes on with the file's version.
  If not, or if the file does not parse, the "changed on disk" dialog opens and nothing is written. Asking for the
  list again also makes "Reload from disk" open the file and not the bundled copy, and it turns New house back on.
- **A late refusal shows in the status line only**, with the scene's name. No dialog opens over another scene.
- **The API is unchanged.** A PUT without a version stays allowed.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/src/lib/api.ts`
- `apps/web/test/scene-source.test.tsx`
- `docs/getting-started.md`, `corpus/wiki/drawing.md` (it still says the proxy answers 500)

## Files you must NOT touch

- `apps/api`, `apps/web/src/ui/SceneDialogs.tsx`, `apps/web/src/state/store.ts`

## What to do

1. Write the tests first, with the file's `fakeApi`: a 502 on PUT and on POST, two Saves at once, an edit between two
   Saves, a scene opened while the listing failed with the file changed and unchanged, and a refusal that arrives
   after another scene was opened.
2. Make the changes.
3. Correct the two docs.
4. Try it with `npm run dev`: Save with the API stopped, start the API, Save again.

## Acceptance

- With the API stopped, Save downloads `<id>.scene.json`, the status line says "The API is not answering. Downloaded
  instead", and the edits still count as unsaved.
- Two Saves at once send one PUT when nothing changed in between. No dialog opens.
- A scene opened from the bundled copy is written only when the file on disk still holds that scene. Otherwise the
  file is untouched and the dialog opens. "Reload from disk" then shows the file.
- A refusal for a scene that is no longer open leaves the open scene's dialog state alone.
- The build with an empty `SOLSTICE_API_BASE` still downloads as before.
- `npm run check` exits 0. Deploy step: `solstice`, web only (or `all`), the owner's.

## Outcome (2026-12-24)

Built in the commit ending (brief 45). The four repairs are in `scene-source.ts` and `api.ts`; the API, the dialogs and
the store are unchanged.

- Tests: 22 new ones in `scene-source.test.tsx`, 19 of them red before the change. The other three hold what had to stay:
  a 500 is still a refusal, a build with no API still downloads, and another scene is saved with its own version.
  Sixteen breaks of the new rules, one at a time, each turned at least one test red.
- Walked in Chromium on a copy, with the dev server and the real API, without WebGL:

| Step | Status line | Written |
| --- | --- | --- |
| Save with the API stopped (the proxy answers 502) | "The API is not answering. Downloaded instead", still unsaved | the download |
| The API started, Save again | "Saved · 59733 bytes", New house is on | one PUT with the file's version |
| An edit and a double click on Save | "Saved", no dialog | one PUT |
| The API stopped later, Save, then New house | the download, then "The API is not answering, so nothing was created" | nothing |
| The page reloaded with the API stopped, the title changed by hand, the API started, Save | "changed on disk", the dialog; Reload from disk shows the title | nothing |
| Save, then Elmsgate opened before the refusal came | "Not saved. greenhollow.scene.json changed on disk since it was opened", no dialog | nothing |

- A build with an empty `SOLSTICE_API_BASE` downloads, counts as saved and asks no API.
- Calls made while building:
  - A Save writes the document it was pressed for. A second press that waits still writes it when another scene is open
    by then.
  - Two presses with the API stopped download one file.
  - A late refusal by the API reads "The API refused the save of greenhollow.scene.json (500)".
  - A file that is gone (404) is a refusal with the API's words, not "changed on disk".
- Left, read in the code and not run: an API started over a file that holds no valid scene doesn't list it, so "Reload
  from disk" opens the bundled copy there. The file stays untouched, and the next Save opens the dialog again.

`npm run check` passes: 1352 tests in 78 files.
