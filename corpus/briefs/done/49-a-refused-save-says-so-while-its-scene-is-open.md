# Task 49: A refused Save says so while its scene is still open

**Depends on:** 48, which changes the same function.

**Builder:** Sonnet: one check moved in front of a wait, and its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A second press on Save waits for the first. If the document has errors, the page says so only after that wait. By then
another
scene can be open, and "Not saved. The document has errors" reads as if it were about that one.

`write` (`apps/web/src/lib/scene-source.ts:126-135`) awaits the save before it and lints the document afterwards. The
document
can't change during the wait, so the answer is known at the press. Rare: it needs a slow first save, an edit that
breaks the
document, a second press and another scene, all in that time. Read in the code by the builder of brief 45, not run.

## Decisions

All settled. None is open.

- **The document is linted at the press, before the wait.** The sentence then shows while its scene is still open.
- **After the wait it is said once more, only if that scene is still open.** Otherwise the first save's "Saved" would
  be the
  last word about a document that wasn't saved.
- **When another scene is open by then, nothing is said about the old one.** The page asked about the unsaved edits
  before it
  opened the other scene.
- **No new words.** The sentence stays as it is and names no file.
- **Stored data stays as it is:** a document with errors is still never sent, and the save before it isn't touched.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/test/scene-source.test.tsx`

## Files you must NOT touch

- `apps/web/src/ui/SceneDialogs.tsx`, `apps/web/src/state/store.ts`, `apps/api`

## What to do

1. Show it first: with `holdPut` in the test file's `fakeApi`, hold the first save, break the document, press Save,
   open the
   other scene, let the first save end, and read the status line. If the wrong sentence can't be made to show, stop,
write
   down why and change nothing.
2. Move the check, and add the case where the scene is still open and the case of the "unsaved changes" dialog, which
   shows the
   status line as its error.

## Acceptance

- Right after the second press the status line says "Not saved. The document has errors".
- With the scene still open, that is also the last line once the first save has ended.
- With another scene open by then, the last line isn't about errors.
- No PUT is sent for the document with errors, and the first save's PUT is the only one.
- The tests that were in `apps/web/test/scene-source.test.tsx` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 49). `write` in `apps/web/src/lib/scene-source.ts` lints the document before its first
wait, so the sentence shows in the same moment as the press. After the wait it is said again only if `loadId` is still
the scene's.

- Shown first, on the old code: with the first save held and another scene opened, the footer ended on "Not saved. The
  document has errors". Right after the second press it still said "Saving…".
- Three tests, which read the editor's footer and the dialog's own line. Two failed on the old code. The dialog's one
  passed there too and guards what it says. Then each rule was broken once: nothing said at the press, not said again
  after the wait, and said over another scene. Each break turned its test red.
- In all three the first save's PUT is the only one, and the file never gets the document with errors.
- Not run in a browser.
