# Task 41: Unsaved edits ask before they go

**Depends on:** none.

**Builder:** Sonnet: one flag and one dialog.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

You draw walls in a house and then pick another scene. The editor asks before it throws the walls away.

`apps/web/src/ui/Toolbar.tsx:68` opens the picked scene at once, and `loadDocument` in
`apps/web/src/state/store.ts:181-196` replaces the document and empties undo and redo. "New house" does the same, and
so does a reload or closing the tab. The dialog for a stale save already warns that reloading discards edits. These
paths don't.

## Decisions

All settled. None is open.

- **The store keeps the document as it was last loaded or saved.** The scene is unsaved when the open document is
  another object, and undoing back to the start makes it clean again.
- **Another scene and a blank new house ask first,** with the existing `Dialog`: "Save", "Discard", "Cancel". Saving
  that fails keeps you where you are.
- **A reload or a closed tab uses the browser's own question** (`beforeunload`), and only while there is something
  unsaved.
- **"Save as a new house" and the stale dialog's Reload don't ask.**
- **A scene that can't be saved because the API is down** offers Discard and Cancel only.

## Files you OWN

- `apps/web/src/state/store.ts`, `apps/web/src/lib/scene-source.ts`, `apps/web/src/ui/Toolbar.tsx`, the new-house
  dialog and their tests

## Files you must NOT touch

- `apps/web/src/engine/`, the API

## What to do

1. Add the saved document to the store and test clean, edited, undone and saved.
2. Ask in the two places, and add the browser's question.

## Acceptance

- Draw a wall, pick another scene, press Cancel: the wall and its undo step are there.
- On a clean document nothing asks.
- `npm run check` exits 0. Deploy step: `solstice`, web only, the owner's.

## Outcome (2026-12-22)

Built in the commit ending (brief 41). The store keeps `savedDocument`; the scene is unsaved when the open document is another object, so undo back to the last load or save makes it clean, and so does a save. Picking another scene and New house ask first; a reload or closed tab gets the browser's question only while something is unsaved. "Save as a new house" and the stale dialog's Reload don't ask.

**A save that fails** leaves the document unsaved. The question stays open with the reason and you stay where you are; a stale save shows the stale dialog instead. A save the API never received downloads the file, as before, and still counts as failed. A dead API behind a proxy answers 502, which reads "The API refused the save (502)". **A save that ends after more edits** marks only what it sent, so the newer edits stay unsaved and nothing is left behind. A save that ends after another load is ignored, its file time too.

Two calls the brief didn't make: in a build with no API, Save downloads the file and that counts as saved, since it is the only save there is; and a save closes the open undo group, so a sun drag after it can be undone back to the saved state. Looked at in a browser at 1280x800, dark and light, on a throwaway server with a copy of the scenes; the browser's own reload question was not seen.
