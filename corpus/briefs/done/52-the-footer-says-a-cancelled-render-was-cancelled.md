# Task 52: The footer says that a cancelled render was cancelled

**Depends on:** none.

**Builder:** Sonnet: one line in one component and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

After Cancel the footer keeps saying "Loading the renderer…", as if something were still going on. It stays until some
other
action writes a line.

`apps/web/src/ui/Viewport.tsx:96` sets the line when a render is asked for. A finished render, a failed one and a
stopped queue
each write their own line afterwards (lines 174, 185 and 188). A cancelled single render leaves the loop at line 177
and writes
nothing. Seen by the builder of brief 46 in a picture taken after Cancel.

## Decisions

All settled. None is open.

- **Cancel sets "Render cancelled",** in the overlay's `onCancel` (`apps/web/src/ui/Viewport.tsx:399`). The app
  already has these
  words for this case: the overlay's own announcement says "render cancelled"
(`apps/web/src/ui/RenderOverlay.tsx:28`).
- **It is set at the press, not when the render has ended.** Escape goes through the same function. A person hears the
  answer
  at once, also while the scene is still being prepared.
- **A cancelled queue still ends with "Queue stopped after 1 of 4".** That line comes afterwards and says more.
- **What the footer says while a render runs is not part of this:** 54.

## Files you OWN

- `apps/web/src/ui/Viewport.tsx`
- a new test file beside `apps/web/test/viewport-drag.test.tsx`, with a stand-in engine as that one has

## Files you must NOT touch

- `apps/web/src/engine/`, `apps/web/src/ui/RenderOverlay.tsx`, `apps/web/src/ui/Toolbar.tsx`

## What to do

1. Write the test with a stand-in engine: a render that is cancelled, one that ends, one that fails, and a queue of
   two that is
   cancelled in its second shot. Read the store's status after each. The first is red.
2. Add the line.

## Acceptance

- After Cancel and after Escape the footer says "Render cancelled".
- A finished render still says "Render downloaded", a failed one "Render failed: …", and a stopped queue "Queue
  stopped after 1
  of 2".
- Seen in a browser with software WebGL: a render started and cancelled, with a picture of the footer.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 52): `onCancel` in `apps/web/src/ui/Viewport.tsx` sets the line after it has told the
engine to stop.

- Five tests in `apps/web/test/viewport-render.test.tsx`, with a stand-in engine whose render ends only when the test
  ends it. They render the whole editor and read its footer, where the brief said the store. The two about Cancel and
  Escape failed on the old code. The other three guard the lines of a finished render, a failed one and a stopped queue.
- Each rule broken once: no line on Cancel (2 red), the line set later than the press (2), a stopped queue that says
  nothing (1).
- Seen in headless Chromium with software WebGL, on a built copy: a render of the viewport at 1280 × 720 started, then
  cancelled while the overlay said "Building BVH", once with Cancel and once with Escape. The footer went from "Loading
  the renderer…" to "Render cancelled" at the press and kept it after the render had ended. A picture shows it.
- Not run in a browser: a render that ends, one that fails, and a queue.
