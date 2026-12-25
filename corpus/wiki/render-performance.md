---
summary: What a render actually costs — end-to-end timings, the sample-convergence curve behind the 600-sample default, and the measured finding that the bundled denoiser makes things worse.
updated: 2026-12-25
---

# Render performance

Everything here was measured on this machine, through a GPU-backed browser — see
[running-on-a-gpu.md](running-on-a-gpu.md), because measuring on SwiftShader by
accident is the easiest mistake available.

## The first render that ever finished

Until 2026-09-11 every render in this project's life had been cancelled, so
`toBlob` and the download after it had never executed. The first one to run to
completion produced **a fully black PNG** — 44 KB of RGB(0,0,0) at 1920 × 1080,
after fourteen minutes, while the screen had shown the correct image throughout.

The renderer is constructed without `preserveDrawingBuffer`, so the drawing
buffer is cleared before the next compositing step. A `toBlob` issued a frame
later — which is what `startRender` did, after the accumulation loop had already
yielded — reads an empty buffer.

The fix is to snapshot **in the same tick as the final sample**, from inside the
loop. `preserveDrawingBuffer: true` would also work and would tax every 60 fps
viewport frame, forever, for a read that happens once per render.

The lesson is not about WebGL. It is that a fourteen-minute operation whose
output nobody had ever opened was wrong in the most basic possible way, and four
pieces of work had been verified against *screenshots of the viewport* rather
than against the artefact.

### Measured, end to end

| | |
|---|---|
| 600 samples at 1920 × 1080 | **~870 s** (14.5 min), 0.69 samples/s |
| 400 samples at 960 × 540 | 4.87 samples/s |

**Window occlusion does not throttle it.** Measured: 97.9 samples at 20.1 s in
the foreground, then 332 at 68.2 s after 48 s completely covered by another
maximised window — 4.87 samples/s across both. A genuinely backgrounded *tab* is
still untested; the in-tick capture means such a stall would delay a render
rather than corrupt it.

## The canvas is the size that was asked for (2026-12-24)

Three facts that make a render cost more than its numbers say:

- **three.js multiplies `setSize` by the pixel ratio**, and the viewport uses the screen's, up to 2. A render takes a
  ratio of 1, or a 1280 × 720 render on a screen scaled to 200% runs at 2560 × 1440, four times the pixels.
- **The path tracer compares the canvas size before every sample** (`_updateScale` in `three-gpu-pathtracer` 0.0.24)
  and starts again from zero when it changed. A resize, or opening the plan, must not reach the canvas during a render.
- **The viewport is fitted afterwards to its parent's size at that moment**, not to a size remembered from the start.
  With the parent hidden, the resize observer fits it when it shows again.

All three live in `apps/web/src/engine/viewportSize.ts`, tested with a stand-in renderer
(`apps/web/test/viewport-size.test.ts`). The resize observer and `startRender` both go through it, and
`PathTraceSession` no longer sizes the canvas itself.

A render cancelled while its BVH is still building ends at the press (since 2026-12-25). `renderedImage` in
`apps/web/src/engine/renderWait.ts` waits for the preparation or the cancel, whichever comes first. The viewport is
fitted at once, and disposing the session terminates the worker in the middle of its build. That is safe: the worker
holds the path tracer's own merged geometry and none of the scene's. What comes before the worker, merging the
scene's geometry, runs on the page's own thread and can't be cancelled.

The timings above are for the size named in the table: the canvas they ran on was that size times the screen's ratio,
which was not recorded.
