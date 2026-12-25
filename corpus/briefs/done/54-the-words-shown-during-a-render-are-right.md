# Task 54: The words shown during a render are right

**Drawing:** design/54-the-words-shown-during-a-render-are-right/, approved 2026-12-25. Where a number here and the
drawing differ, the drawing wins.

**Depends on:** 52, which writes the same line in the footer.

**Builder:** Sonnet: one rounded number and one line in the footer, after the drawing.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The overlay of a running render counts "2.889 / 2,000 samples". The fraction is a part of the picture that is done,
not
something a person can use. Below it the footer says "Loading the renderer…" for the whole render, which can take a
quarter of
an hour.

- `apps/web/src/ui/RenderOverlay.tsx:56` prints the path tracer's count as it comes. The library adds one ninth for
  each of the
  nine tiles of a sample. Seen by the builder of brief 46.
- `apps/web/src/ui/Viewport.tsx:96` sets the footer's line before the renderer's code is fetched, and nothing replaces
  it once
  that code has arrived. In a queue it also covers "Rendered 1 of 4". Read in the code, not run.

## To draw first

The 3D view at 1280 x 800 during a render, today and proposed, in the dark theme:

- the overlay with "2 / 2,000 samples" in place of "2.889 / 2,000 samples"
- the footer with "Path tracing" in place of "Loading the renderer…" once the renderer runs, and with "Rendered 1 of
  4" during
  the second shot of a queue

## Decisions

All settled. None is open.

- **The count is rounded down.** A sample counts when all of it is done. The library makes the count whole after the
  last tile,
  so the last number is the full one.
- **The bar under the count keeps the fraction,** so it still moves during the first slow samples.
- **"Loading the renderer…" shows only while the code is being fetched.** "Path tracing" is the overlay's own word for
  what
  follows (`apps/web/src/ui/RenderOverlay.tsx:46`).
- **In a queue the line "Rendered 1 of 4" stays until the next one.** The renderer is already there, so nothing is
  loading.
- **The announcement for screen readers doesn't change.**

## Files you OWN

- `apps/web/src/ui/RenderOverlay.tsx`, `apps/web/test/chrome.test.tsx`
- `apps/web/src/ui/Viewport.tsx`, and the test file that the brief before this one added
- `apps/web/src/engine/SandboxEngine.ts` (the events of `startRender` only)

## Files you must NOT touch

- `apps/web/src/engine/PathTracer.ts`, `apps/web/src/engine/queue.ts`

## What to do

1. Tests: counts of 0.111, 2.889 and 600 in the overlay; the footer's line before and after the renderer's code has
   come, for
   one render and for a queue.
2. The two changes.
3. A picture of a running render in a browser with software WebGL.

## Acceptance

- The built page or window is captured beside the pictures in `design/54-the-words-shown-during-a-render-are-right/`,
  and the outcome names every difference.
- The picture looks like the approved drawing.
- The overlay never shows a fraction, and a finished render shows the full number.
- The footer says "Loading the renderer…" until the code has come and not after.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 54). `RenderOverlay` rounds the count down and leaves the bar its fraction. The engine
has a second event, `onRenderLoaded`, sent when `PathTracer.ts` has come, and both events carry the request. `Viewport.tsx`
writes a line for a single render and for a queue's first shot only.

- Eight new tests. Five in `chrome.test.tsx`: counts of 0.111, 2.889, 1999.889 and 600, and the bar within a sample.
  Three in `viewport-render.test.tsx`: the renderer's code held back and let go, a second render on the same page, and a
  queue of three. Six failed on the old code; the full number and the bar are as they were.
- The stand-in engine of `viewport-render.test.tsx` now waits for the code before it shows progress, and sends the queue
  with it. What its five older tests hold is the same.
- Each rule broken once: the count rounded to the nearest (2 red), the bar without its fraction (1), no line once the code
  has come (3), "Path tracing" for every shot (1), "Loading the renderer…" for every shot (1), no loading line (6), a
  single render not counted as a first shot (6).
- Seen in headless Chromium with software WebGL, on a built page at 1280 x 800, dark, with renders of 64 x 36. With the
  renderer's file held back the footer said "Loading the renderer…"; once it had come, "Path tracing" from "Building BVH"
  on. A list of every text the two places showed:

| Render | Footer | Count |
| --- | --- | --- |
| One | Loading the renderer…, Path tracing | 0, 1, 2 … of 2,000, no fraction |
| A queue of four, in its second shot | Path tracing, Rendered 1 of 4 | 0, 1, 2, 3 / 3, then 0, 1, 2 … of 2,000 |

- Differences from the drawing: the text after the time names the shot, its size and its hour, "South front · 64 × 36 ·
  17:20", as before; the drawing has "South front" alone. The picture behind the overlay is a small render, and the times
  and counts are this run's. The words, their places and colours are the same.
- Not run: a full-size render, a real graphics chip, and the "Render all" button in a browser. The walk sent the request
  that the button sends, with small sizes.
- `npm run check` ran once for this batch, after its last code change. Its result is in the outcome of the last brief.
