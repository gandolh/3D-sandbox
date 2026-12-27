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

## Outcome (2026-12-27)

Built in the commit ending (brief 58). Every render did leave something, and nothing grows after the first one now.

Greenhollow with its models, in headless Chromium with software WebGL, the camera still, renders of 64 x 36 pixels and 2
samples. The numbers are the renderer's own, geometries / textures / programs:

| | Before | Render 1 | Render 2 | Render 3 | Then a cancel | Then a render |
|---|---|---|---|---|---|---|
| Old code | 100 / 26 / 11 | 110 / 110 / 27 | 110 / 114 / 27 | 110 / 118 / 27 | not measured | not measured |
| New code | 100 / 26 / 11 | 110 / 106 / 27 | 110 / 106 / 27 | 110 / 106 / 27 | 110 / 106 / 27 | 110 / 106 / 27 |

- **What stayed, four textures a render,** read from the calls to WebGL: the array with the scene's textures, 1024 x 1024
  x 102 or 408 MB, the colour and the depth of the copied sun's shadow map, 2048 x 2048 each, and the lights' texture
  of 3 x 3. With one of the repairs on at a time, a render left three (lights), two (sun) and one (both).
- **What is made once** is the ten geometries, 78 of the scene's own textures that the viewport hadn't drawn yet, a map
  of 8192 x 512 and the environment's target of 336 x 256. They stay.
- **The array is not freed as the Decisions say.** `three` 0.185.1 sets `renderTarget` on the texture of a plain render
  target only. On that of an array target it is `null`, and a render with `value.renderTarget` disposed left all four
  textures. `emptyTextureArrays` in `apps/web/src/engine/PathTracer.ts` asks the array to hold no texture at the size 1
  x 1. That call belongs to the target, and a target that changes its size disposes itself. The line with
  `value.renderTarget` was left out, since it freed nothing.
- `disposeUniformValues` frees the lights' texture, and its count stays 9. `disposeRenderScene` in the same file is the way
  out of `startRender`: it disposes the copied lights beside the instances.
- Five tests in `apps/web/test/render-leftovers.test.ts`. Four failed on the old code, and the fifth guards that a missing
  internal is skipped. Each rule broken once: the array stays (1 red), a missing `setTextures` throws (2), the lights'
  texture stays (1), a missing one throws (1), the copied sun's map stays (1), the instances stay (1), shared geometry is
  freed too (1), the scene is not emptied (1).
- The images are 64 x 36 before and after, `getError` answered 0 after every render, and the console had no WebGL error.
  After the last render the 3D view drew with its shadows, the same picture as with the old code.
- `path-tracer-teardown.test.ts`, `render-wait.test.ts` and `viewport-size.test.ts` pass unchanged.

### The run in the browser for tasks 59, 62, 63 and 64

One start of the built API and the built web app on a copy, with invented scenes. Every file was compared by its bytes
and its time before and after each step.

- **Task 59.** `table-low` of Greenhollow, raised to 1.5 m in the file, was dropped and saved. One line of the file
  changed: 1.5 became 0.020000000000000018. X is still -3.7 and Z -27.3.
- **Task 62.** A read and two Saves of a drawn house: both 200, and no other file changed.
- **Task 63.** After a late 500 the next Save was written, without a dialog. After a late 500 and a hand edit the dialog
  opened and the file kept the edit. New house whose connection closed before the answer said "The API is not
  answering", and the same press again opened the house. Somebody else's house with the id kept its bytes, and the page
  said that the title is taken. One case is not covered, see
  [task 63](63-a-write-that-ended-in-an-error-is-still-the-pages-own.md).
- **Task 64.** From another address with the old API: the Save was refused by the browser, no file changed, and the footer
  said "The API is not answering. Downloaded instead". With the new one: a check, one `PUT` with the version, no read in
  front of it, "Saved". A file edited by hand in between opened the dialog and stayed as it was. A page from an address
  that isn't on the list could neither read nor save.
- No title can be edited in the app, so the Saves changed a wall's thickness.
- `npm run check` over all six tasks: exit 0, 1483 tests in 85 files, and `npm run scenes` changed no scene file.
