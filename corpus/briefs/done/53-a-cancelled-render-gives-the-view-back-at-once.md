# Task 53: A cancelled render gives the 3D view back at once

**Depends on:** none.

**Builder:** Opus: it ends a worker and frees graphics memory while a build is under way.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A render that is cancelled while its scene is still being prepared doesn't end until the preparation does. Until then
the 3D
view is drawn at the render's size and stretched to the window, and the overlay with its Cancel button stays.

`startRender` (`apps/web/src/engine/SandboxEngine.ts:386-400`) waits for `session.start`, which waits for the path
tracer to
build its search tree in a worker (`apps/web/src/engine/PathTracer.ts:77-87`). `cancelRender` (line 454) only sets a
flag.
`ViewportSize.during` (`apps/web/src/engine/viewportSize.ts:44-58`) fits the view again when that wait is over.
Meanwhile the
build's progress still draws the overlay, now with "Path tracing" and 0 samples. Seen by the builder of brief 46, and
`corpus/wiki/render-performance.md:59-60` says it.

## Decisions

All settled. None is open.

- **The wait for the preparation ends when the render is cancelled.** The session gets a promise that `cancel()`
  settles, and
  the engine waits for whichever comes first.
- **The rest of the way out stays as it is.** The view is fitted, the session is disposed, and that ends the worker:
  `dispose()` of the worker's class terminates it. The unfinished build stops there and holds no memory afterwards.
- **Terminating is safe at that point.** The worker is given the buffers of the path tracer's own merged geometry, not
  the
  scene's, and what follows its answer runs in one go, so a click on Cancel can't land in the middle of it.
- **No second render can overlap.** The store's `rendering` is true until `startRender` has returned, and a new render
  is
  refused until then. The guard in `ViewportSize` stays; its comment about a render that ends late goes, because none
does.
- **The short part before the worker starts can't be cancelled:** it runs on the page's own thread and holds the click
  back.

## Files you OWN

- `apps/web/src/engine/SandboxEngine.ts`, `apps/web/src/engine/PathTracer.ts`
- `apps/web/src/engine/viewportSize.ts` (its comment only)
- a small new module beside them for the wait, and its test in `apps/web/test`
- `corpus/wiki/render-performance.md`

## Files you must NOT touch

- `apps/web/src/engine/queue.ts`, `apps/web/src/ui/`, `apps/web/test/viewport-size.test.ts`,
  `apps/web/test/path-tracer-teardown.test.ts`

## What to do

1. Show it first. In Chromium with software WebGL, on a copy, start a render of Villa Carpathia and press Cancel while
   the
   overlay says "Building BVH". Write down the canvas's width and height and how long the overlay stays. If Cancel
can't be
   pressed before the build ends, make the worker slower in the copy. If it still can't be shown, stop, write down why
and
   change nothing.
2. Move the wait into a function that takes the session, so that a test can pass a stand-in whose preparation never
   ends. Test
   a cancel during the preparation, a cancel during the samples, a render that ends, and a preparation that fails.
3. Use it in the engine, and do step 1 again.
4. Correct the wiki's paragraph.

## Acceptance

- In the same walk, the overlay is gone and the canvas has the viewport's size within a second of Cancel, while a
  build that is
  left alone takes longer than that.
- A render started right after the cancel runs to its end and gives an image. The console has no WebGL error.
- After three cancelled preparations, `renderer.info.memory` has the numbers it had before the first.
- `apps/web/test/viewport-size.test.ts` and `apps/web/test/path-tracer-teardown.test.ts` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 53). `renderedImage` in `apps/web/src/engine/renderWait.ts` waits for the preparation
or the cancel, whichever comes first, then for the last sample as before. `cancel()` in
`apps/web/src/engine/PathTracer.ts` settles the promise it waits for, and `startRender` calls it.

Shown first and measured again after, in headless Chromium with software WebGL, on a built copy with Villa Carpathia and
a window of 900 × 600. Its own build took less than half a second, so the copy's worker was made to work 6 s longer.

| Cancel at "Building BVH", three times | Before | After |
|---|---|---|
| Overlay gone and canvas back from 1280 × 720 to 466 × 442 | 6.9, 7.3 and 6.7 s | 0.06, 0.10 and 0.04 s |
| Overlay after the press | "Path tracing", 0 samples | none |
| Textures in `renderer.info.memory`, 20 at first | 21, 22, 23 | 20, 20, 20 |
| Geometries, 19 at first | 19, 19, 19 | 19, 19, 19 |

- That copy drew boxes for the furniture. With the models loaded the same three cancels took 0.06, 0.26 and 0.14 s, and
  the memory stayed at 38 textures and 19 geometries.
- A build left alone stayed on the overlay for 6.3 s. Every worker that was made was also terminated.
- A render of 96 × 64 with one sample, asked for right after the third cancel, ended and downloaded its image. The console
  had no WebGL error.
- Five tests in `apps/web/test/render-wait.test.ts`: the four cases asked for, with a stand-in, and the real session with a
  worker that never answers. The two about a cancel during the preparation failed on the old code.
- Each rule broken once: the wait ignores the cancel (2 red), `cancel()` settles nothing (1), the worker is not ended (1),
  a cancelled render gives an image (3), nobody looks for the last sample (1), the wait ends with the preparation (2), a
  failed preparation is swallowed (1).
- Not run: a real graphics chip, a queue in a browser, and Firefox or Safari.
