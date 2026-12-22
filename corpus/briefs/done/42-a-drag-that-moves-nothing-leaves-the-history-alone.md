# Task 42: A drag that moves nothing leaves the history alone

**Depends on:** none.

**Builder:** Sonnet: one early return.

**Before you start:** run `brief-board guide`.

Filed 2026-12-22 by an improvements sweep over the estate's repos. The code was read again before filing. Line numbers
are from that day.

## Context

Roofs, slabs and rooms can't be dragged, and the editor says so. The attempt must not touch Undo and Redo.

`apps/web/src/ui/Viewport.tsx:68-75` runs the move inside `editDocument` and looks at the result afterwards.
`editDocument` in `apps/web/src/state/store.ts:313-338` has added a step and emptied Redo by then, whether or not
anything changed. Undo a few steps, drag a roof, and Redo is gone, while Undo offers "Undo Move roof", which does
nothing.

## Decisions

All settled. None is open.

- **The change function may return `false`, meaning "nothing changed".** `editDocument` then leaves the document, the
  history and the group as they are, and returns `false` itself.
- **The mesh goes back to its place.** Today that happens because the document is a new object, so the viewport now
  has to put it back itself.
- **The message stays.**

## Files you OWN

- `apps/web/src/state/store.ts`, `apps/web/src/ui/Viewport.tsx` and their tests

## Files you must NOT touch

- `translateEntity`

## What to do

1. Test the store with a change that returns `false`, with steps in Redo.
2. Use it in the viewport and put the mesh back.

## Acceptance

- After dragging a roof, Undo and Redo are as before, the message shows and the roof is in its place.
- `npm run check` exits 0. Deploy step: `solstice`, web only, the owner's.

## Outcome (2026-12-22)

Built in the commit ending (brief 42). `editDocument` takes a change that may return `false` and then keeps the document, the history and the open group; it returns whether the document changed, so an edit the schema refuses returns `false` too and the viewport puts the mesh back for that as well. The viewport puts it back by drawing the unchanged document again. Tests: the store with steps in Redo, and `viewport-drag.test.tsx` with a stand-in engine (happy-dom has no WebGL). Not tried by hand in a browser.
