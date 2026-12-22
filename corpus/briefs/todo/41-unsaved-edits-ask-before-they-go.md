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
