# Task 46: A render keeps the size it was asked for

**Depends on:** none.

**Builder:** Sonnet: two files in the engine and one test with a stand-in renderer.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

A path-traced render is not always the size it was asked for. On a screen scaled to 125% or 200% it is larger and
slower, and a window that changes size while it runs restarts it at the wrong size.

The README says a shot renders "at each shot's own camera, clock and resolution". Two things break that:

1. **The screen's scale is multiplied in.** `SandboxEngine.ts:88` sets the pixel ratio to the screen's, up to 2.
   `PathTracer.ts:78` then calls `setSize(width, height)`, and three.js multiplies that by the pixel ratio. A 1280 ×
   720 render ran at 1600 × 900 with a ratio of 1.25 and at 2560 × 1440 with a ratio of 2. The second has four times
   the pixels, so it takes about four times as long. "Render all" shows its estimate, "~58 min" for Greenhollow, for
   the size that was asked for.
2. **The viewport's resize reaches the render.** The observer at `SandboxEngine.ts:506-512` calls `setSize` with the
   viewport's size whenever its parent changes size, also while a render runs. Resizing the window does that, and so
   does opening and closing the plan, because the 3D view is hidden meanwhile. A running 1280 × 720 render went to
   1006 × 713 after the plan was opened and closed. The path tracer compares the canvas size before every sample and
   starts again from zero when it changed (`_updateScale` in `three-gpu-pathtracer` 0.0.24). A 600-sample render at
   1920 × 1080 takes 14.5 minutes by `corpus/wiki/render-performance.md`, so a press on Plan near the end costs that
   time again, and the image is then taken at the viewport's size and shape.

## Decisions

All settled. None is open.

- **While a render runs, the pixel ratio is 1** and the canvas is exactly the width and height that were asked for.
- **While a render runs, a resize changes nothing.** Plan stays enabled and the render goes on behind it.
- **When it ends, in any way, the viewport is fitted again** to the size its parent has now, with the screen's pixel
  ratio and the camera's aspect. Today it goes back to the size remembered from the start, which is wrong if the
  window changed meanwhile. If the parent is hidden, the observer fits it when it shows again.
- **No larger render for sharp screens.** Who wants a larger image sets it in the shot.

## Files you OWN

- `apps/web/src/engine/SandboxEngine.ts`, `apps/web/src/engine/PathTracer.ts`
- one small module beside them for the size handling, and its test in `apps/web/test/`
- `corpus/wiki/render-performance.md`

## Files you must NOT touch

- `apps/web/src/engine/queue.ts`, the shots in `scenes/`, `apps/web/src/ui/`

## What to do

1. Move "take the render's size" and "give the viewport its size back" into functions that take the renderer, so a
   test can pass a stand-in with `getPixelRatio`, `setPixelRatio` and `setSize`.
2. Test them: ratios 1, 1.25 and 2, a resize during the render, a resize while the parent is hidden, a cancelled
   render and a failed one, and two shots in a queue.
3. Use them in the engine. Leave the observer in place and let it return early during a render.
4. Check in a browser with a device scale factor of 2: start a render, read the canvas's width and height, open and
   close the plan, read them again, cancel, and look at the viewport.

## Acceptance

- A render of width × height draws on a canvas of exactly that size with a pixel ratio of 1, 1.25 and 2.
- Opening and closing the plan, or resizing the window, during a render leaves the canvas size and the sample count
  alone.
- After a finished, cancelled or failed render the viewport is sharp and not stretched, also when the window was
  resized meanwhile.
- `npm run check` exits 0. Deploy step: `solstice`, web only (or `all`), the owner's.

## Outcome (2026-12-24)

Built in the commit ending (brief 46). The size handling is `apps/web/src/engine/viewportSize.ts`. The resize observer
and `startRender` go through it, and `PathTraceSession.start` no longer sizes the canvas.

- Tests: 13 in `viewport-size.test.ts`, with a stand-in renderer that multiplies by the pixel ratio as three.js does.
  Against the old behaviour, 7 of them failed. Then each rule was broken once: the ratio multiplied in (5 red), the
  resize let through during a render (2), the size remembered from the start (4), and any render's end releasing the
  canvas (1).
- Run in headless Chromium with software WebGL, device scale factor 2, on a copy with a 64 × 36 shot, the old engine
  files first and then the new ones. "Parent narrowed" sets the viewport's parent to 500 px by its style, which is what
  the resize observer sees when a window shrinks.

| Step | Old canvas, samples | New canvas, samples |
| --- | --- | --- |
| Rendering | 128 × 72, 0.556 | 64 × 36, 0.556 |
| Plan open | 128 × 72, 0.889 | 64 × 36, 0.889 |
| Plan closed | 1692 × 1226, 0.222 | 64 × 36, 1.222 |
| Parent narrowed to 500 px | 1000 × 1226, 0.222 | 64 × 36, 1.556 |
| Cancelled | 1692 × 1226, stretched | 1000 × 1226, fitted |

- Also seen with the new files: a 2-sample render finishes and downloads, and the viewport is 1332 × 1026 for a parent
  of 666 × 513; a render cancelled with the plan open is fitted when the plan closes.
- Not run: a full-size render, "Render all", a real GPU, a failed render and a queue in a browser (the tests cover
  both). The software renderer stops producing frames a few samples in, with the old code too, so no long accumulation
  was watched.
- A render cancelled while its acceleration structure is still building ends when the build does; until then the
  viewport is drawn at the render's size, stretched. It was so before.

`npm run check` passes: 1365 tests in 79 files. Deploy: `node cli.ts solstice deploy`, the owner's.
