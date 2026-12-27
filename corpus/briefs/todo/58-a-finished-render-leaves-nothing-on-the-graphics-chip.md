# Task 58: A finished render leaves nothing on the graphics chip

**Depends on:** none.

**Builder:** Opus: a measurement decides what is freed, and the leftovers sit in the inside of a library.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

After the first finished render the page holds more graphics memory than before it. Nobody measured whether every
render adds to that. If it does, a queue of shots slowly fills the graphics chip.

The builder of brief 53 saw 10 more geometries and 5 more textures in `renderer.info.memory` after one finished
render. Cancelled renders leave nothing since that brief.

`dispose()` in `apps/web/src/engine/PathTracer.ts:126-138` frees what the path tracer made, and `disposeUniformValues`
(lines 200-210) calls `dispose()` on each value of its material. Read in the code of `three-gpu-pathtracer` 0.0.24 and
`three` 0.185.1, not run, three things look as if they stay after every render:

- **The array with the scene's textures.** The uniform `textures` holds the texture of a render target (`new
  RenderTarget2DArray().texture`). `three` frees such a texture only when the target itself is disposed, so
  `dispose()` on the texture frees nothing. This is the large one: a layer of 1024 x 1024 for each texture of the
  scene.
- **The lights' small texture.** The uniform `lights` holds it in its field `tex`, and that object has no `dispose`.
- **The shadow map of the copied sun.** `buildRenderScene` (`apps/web/src/engine/SandboxEngine.ts:411-432`) clones the
  sun with its shadow. While the path tracer's shader compiles, the library draws the render scene with the normal
  renderer, which gives that clone a shadow map of its own. The way out (lines 397-402) disposes instanced meshes
  only.

What is probably made once and kept on purpose is the renderer's own helper for environment maps, with about ten small
geometries.

## Decisions

All settled. None is open.

- **Measure first, repair only what grows.** If the numbers after the second and third render are those after the
  first, the brief ends with the numbers in its outcome and in the wiki, and no code changes.
- **A render target is freed through the target.** `three` keeps it on the texture as `renderTarget`, so the teardown
  disposes `value.renderTarget` where there is one, beside today's call.
- **The copied sun is disposed in `startRender`'s way out,** with `dispose()` of the light, which frees its shadow
  map. The viewport's own sun keeps its map.
- **What the library's internals no longer have is skipped, not thrown,** as the comment above
  `disposeTracerInternals` says today. The path tracer's version doesn't change.
- **What is made once stays.** Only growth from one render to the next is a fault.
- **Stored data isn't touched:** no scene file and no index is read or written by this.

## Files you OWN

- `apps/web/src/engine/PathTracer.ts`, `apps/web/src/engine/SandboxEngine.ts` (the way out of `startRender` only)
- a new test file for what the teardown frees, in `apps/web/test`
- `corpus/wiki/render-performance.md` (the numbers)

## Files you must NOT touch

- `apps/web/src/engine/renderWait.ts`, `apps/web/src/engine/viewportSize.ts`, `apps/web/src/engine/queue.ts`,
  `apps/web/src/ui/`, `apps/web/test/path-tracer-teardown.test.ts`

## What to do

1. In headless Chromium with software WebGL, on a built copy of Greenhollow with its models loaded, wait until the
   models and textures have arrived. Then run three small renders one after the other (64 x 36 pixels and 2 samples
   ended in an earlier run). Keep the camera still. Write down geometries, textures and programs before the first and
   after each.
2. If nothing grows after the first, write the numbers down and stop.
3. If something grows, find out which of the three it is by freeing one at a time and measuring again. If the growth
   has another cause, name it and free that.
4. Test the teardown with stand-ins: a uniform whose texture belongs to a render target frees the target, the lights'
   texture is freed, the cloned sun's shadow map is freed, and a missing internal is skipped.
5. Measure three renders again, and once a render, a cancel and a render.

## Acceptance

- The outcome has a table with the numbers before the first render and after each of the three, before and after the
  repair. After it the second and the third render leave the numbers of the first.
- The image of a render is the same size as before, and the console shows no WebGL error in the run.
- The 3D view draws with its shadows after the third render, seen in a capture.
- `apps/web/test/path-tracer-teardown.test.ts`, `apps/web/test/render-wait.test.ts` and
  `apps/web/test/viewport-size.test.ts` pass unchanged.
- `npm run check` exits 0.
