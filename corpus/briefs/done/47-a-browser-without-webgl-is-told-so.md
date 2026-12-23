# Task 47: A browser without WebGL is told so

**Drawing:** design/47-a-browser-without-webgl-is-told-so/, approved 2026-12-23. Where a number here and the drawing
differ, the drawing wins.

**Depends on:** none for the code. [Task 44](../todo/44-a-changed-scene-file-leaves-the-open-scene-alone.md) and
[task 45](../todo/45-save-says-what-happened-and-never-writes-blind.md) edit other sections of
`docs/getting-started.md`, the only file shared with them. If one of them is being built, this one waits for it.
[Task 46](../todo/46-a-render-keeps-the-size-it-was-asked-for.md) stays in the engine and this one stays out of it, so
they share no file.

**Builder:** Opus: the effect that starts the 3D view is cut in two, and playback, walking and renders for everybody go
through it.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. Proved, by a script against a copy: Chromium
started with its 3D turned off shows a blank page. Two page errors, "THREE.WebGLRenderer: Error creating WebGL
context.", and `#root` has no children and no text. The rest of this brief was read in the code and not run. Line
numbers are from that day.

## Context

In a browser without WebGL the whole editor is gone, though only the 3D view needs it. People meet this with hardware
acceleration turned off, with a blocked graphics driver, over a remote desktop and on old machines.

`apps/web/src/ui/Viewport.tsx:60` makes the engine inside an effect, with nothing around it.
`apps/web/src/engine/SandboxEngine.ts:87` makes three.js's `WebGLRenderer`, which throws when the browser gives it no
context. React has no error boundary to stop at, so it removes everything: the toolbar, the plan, the scene tree, the
inspector and Save.

None of those needs the graphics card. Outside `Viewport.tsx`, no component holds the engine. The toolbar and the
timeline reach it through window events, and the tree, the inspector, the plan and Save work on the store. Two things
they use are set up in the engine's effect, though, and would be lost if it only returned early:

- **the player** behind Play and the "Animation time" slider (`Viewport.tsx:215-262`)
- **the asset loader** (`Viewport.tsx:264-265`). It brings the model sizes that the inspector shows
  (`apps/web/src/ui/Inspector.tsx:405-409`) and that "Drop to floor" uses (`Inspector.tsx:286-296`). Today the sizes
  are dropped when there is no engine (`Viewport.tsx:301`). A piece dropped onto a table would then land at the height
  of a stand-in box.

The owner's decision, 2026-12-23: yes. The 3D area says so in one sentence, and the plan, the scene tree and the
inspector keep working. Drawn first.

**Drawn:** the app at 1280 x 800 in the dark theme, which a first visit gets, with Greenhollow open. First as it was
without WebGL: a blank page in the `chrome` colour. Then as approved: the sentence in the middle of the 3D area, Keys in
that area's bottom-right corner, the toolbar with its six 3D controls dimmed, and the scene tree, the inspector and the
timeline as they are with WebGL. The toolbar is already wider than 1280 px (`corpus/wiki/status.md:165-167`), so "Render
all" is clipped in the drawing too. There is no drawing at 390. The app has no phone layout: at 390 x 844 the same
script measured the 3D view at 0 px wide in a page 1311 px wide, and `corpus/wiki/status.md:168` says the same.

## Decisions

All settled. None is open.

**Finding out**

- **A `try`/`catch` around `new SandboxEngine(…)`, and no check before it.** three.js r185 (pinned at 0.185.1) asks the
  canvas for `webgl2`, asks once more without attributes, and then throws
  (`node_modules/three/src/renderers/WebGLRenderer.js:391-416`). That is the real answer. A throwaway canvas can get a
  context where the real one doesn't, and it costs every visitor a second context. It would also say "no" in
  `apps/web/test/viewport-drag.test.tsx`, which puts a stand-in engine in a page that has no WebGL.
- **Only that error is caught:** an `Error` whose message contains `Error creating WebGL context`, which covers both of
  three.js's messages. Anything else is a bug and is thrown on. The version is pinned and the new test runs the real
  three.js, so a changed message turns the test red.
- **Nothing needs cleaning up after the failure.** The renderer is made before the engine's controls, its resize
  observer and its frame loop (`SandboxEngine.ts:87`, `:97-140`).
- **The answer is kept in the store** as `webgl: boolean`, `true` at the start, because the toolbar needs it too.
  Nothing sets it back. A reload asks again.
- **No error boundary.** It would remove the whole `Viewport`, and the player and the asset sizes with it. It also
  doesn't catch what the engine throws in its frame loop, in an event or after an `await`. An engine that breaks later
  is another fault with another sentence.
- **A context lost later (`webglcontextlost`) is not in this brief.**

**What the 3D area shows**

- **The sentence, word for word:** "This browser cannot draw the 3D view, but the plan, the scene tree and the
  inspector still work." "This browser cannot" is how the app words the folder notice
  (`apps/web/src/ui/Toolbar.tsx:247`), and "3D view" is the name in the keys manual (`apps/web/src/ui/keys.ts:15`).
- **Where:** `Viewport` returns it instead of the canvas, in the box the canvas was in, centred both ways:

  ```tsx
  <div className="relative flex min-w-0 flex-1 items-center justify-center bg-chrome px-6 text-center text-[11.5px] text-muted">
    <p role="alert">…</p>
    <KeysButton className="right-2.5 bottom-2.5" />
  </div>
  ```

- **The look** is the plan's empty state (`apps/web/src/ui/PlanView.tsx:20-26`) with two tokens changed. The ground is
  `bg-chrome`, because the text colours are checked for contrast on `chrome` and `panel` only
  (`apps/web/test/contrast.test.ts:45-48`), and `viewport` is nearly black in the light theme too. The text is
  `text-muted`, not `text-danger`: nothing is wrong with the scene. No new colour, icon or button.
- **`role="alert"`**, as on a sheet that cannot be drawn (`apps/web/src/ui/plan/PlanSheet.tsx:15-23`). The sentence
  arrives after the page does, and a `status` that arrives with its text already in it is often not read out.
- **Gone with the canvas:** the lens label, the selection label and the triangle count. They describe a picture that
  isn't there. The Keys button stays, because the manual also covers the plan, the tree and Undo.
- **The plan does not open by itself.** The sentence names it, and Plan is in the toolbar.

**Each control without WebGL**

Disabled, with the dimmed look each one already has (`disabled:opacity-40`, or `data-disabled:opacity-40` in `Select`
and `Checkbox`):

| Control | Where | Why |
|---|---|---|
| Context | `Toolbar.tsx:124-131` | only the 3D view shows the surroundings |
| Colliders | `Toolbar.tsx:133-138` | drawn in the 3D view only |
| View | `Toolbar.tsx:144-151` | it says how the 3D view draws |
| Shot to render | `Toolbar.tsx:197-214` | it moves the camera and names what Render makes |
| Render | `Toolbar.tsx:216-233` | the path tracer runs on the same WebGL |
| Render all | `Toolbar.tsx:234-266` | the same, and it would ask for a folder first |

- **Their `title` becomes "This browser has no WebGL, so there is no 3D view".** The toolbar already says on the
  `title` why a control is off (`duringRender`, `Toolbar.tsx:70`; "This build has no API, so …", `:38`), and this one
  gives the reader the word to search for.

Left working, with no change to the component:

| Control | What it needs |
|---|---|
| Scene, New house, Save | the store and the API |
| Undo, Redo, the theme, Plan and all its tools, Sheet | the store |
| Scene tree, every inspector field, Solar time | the store |
| Drop to floor | the physics engine, which has no graphics, and the asset sizes |
| Play and Animation time | the player |
| Keys, `?` | the store |

- **Play is still worth having:** the clock, the sun's altitude and azimuth and the mark on the day band move, and the
  time is kept at the end, as today.
- **The camera keys and G do nothing**, because `bindCameraKeys` is not called. So Ctrl+W closes the tab without the
  question that guards the "down" key.
- **There is no screenshot or export button** besides Render and Render all.
- **Two lines in the inspector stay as they are**, though they name the viewport and the gizmo (`Inspector.tsx:38` and
  `:179`). The first is still true of the tree, and rewording them is not part of this.

**The assets**

- **Without an engine only the models are loaded.** A size comes from a model and from nothing else
  (`apps/web/src/engine/AssetLoader.ts:174-175`). The impostors and the material maps are only drawn, and they are 10.9
  of the 18.1 MB the build ships (`corpus/wiki/assets.md:176-181`).

## Files you OWN

- `apps/web/src/ui/Viewport.tsx`, `apps/web/src/ui/Toolbar.tsx`
- `apps/web/src/state/store.ts` (the `webgl` field and its setter)
- `apps/web/test/no-webgl.test.tsx` (new)
- `docs/getting-started.md` (line 6 only), `corpus/wiki/architecture.md` (step 6 of the pipeline)
- `corpus/verify/<the day you build>-no-webgl/` (new, the shots)

## Files you must NOT touch

- `apps/web/src/engine/` (task 46 owns two files there)
- `apps/web/src/lib/scene-source.ts`, `apps/web/src/lib/api.ts` (task 45), `apps/web/src/scenes.ts` (task 44)
- `apps/web/src/ui/Inspector.tsx`, `SceneTree.tsx`, `Timeline.tsx`, `PlanView.tsx`, `KeysManual.tsx` and
  `apps/web/src/components/ui/`
- the tests that exist
- `corpus/wiki/decisions-web.md`: it is at the lint's limit of 200 lines, so one more line fails the check

## What to do

1. **Write `apps/web/test/no-webgl.test.tsx` first.** Nothing stands in for the check: happy-dom's `getContext` returns
   null, so the real engine and the real three.js fail there as in the browser. The name must end in `.tsx`, which is
   what runs in happy-dom (`vitest.config.ts`). `__API_BASE__` is not defined in tests, so the app opens the bundled
   Greenhollow and calls no API.
   - Before each test, set `webgl` back to `true` and silence `console.error`, where three.js reports the failure.
   - Mock `../src/engine/AssetLoader.js`, keeping the real `assetsNamedBy`. The stand-in's `load` records what it was
     asked for and returns a `count` of 1 and a size of 1 x 2 x 0.5 for `polyhaven/scandinavian_masonry_heater`.
   - Render `<App />` in `<StrictMode>`, as `apps/web/src/main.tsx:9-13` does, and expect:
     - the sentence, by its `alert` role, and nothing labelled "3D view"
     - a click on W-01 in the tree shows it in the inspector, a new Thickness changes the document, Undo takes it back,
       and Save (with the download link's `click` stubbed) leaves the scene saved
     - Plan opens the plan (`plan-surface`)
     - the six controls of the table are disabled and carry the title; Save, Plan and Play are not disabled
     - a `solstice:transport` event with `{ action: "seek", at: 6 }` changes the document's solar time
     - `stove-hearth` shows "1.00 × 2.00 × 0.50 m", and the loader was asked for no impostors and no materials
   - One more test: with `HTMLCanvasElement.prototype.getContext` stubbed to return `{}`, three.js fails in another way.
     Rendering `<Viewport />` still throws, and `webgl` stays `true`.
   - Run it. The first group is red because `render` throws three.js's error.
2. **Add `webgl` and `setWebgl(webgl: boolean)`** to `store.ts`.
3. **Cut the effect at `Viewport.tsx:56-284` in two**, in this order in the file, both with `[]`:
   - *The engine's effect* keeps the canvas, the engine, the first `setDocument`, the render and frame listeners,
     walking and the camera keys. Make the engine in a function above the component that returns `SandboxEngine | null`
     and holds the `try`/`catch`. On null, call `setWebgl(false)` and return before anything is bound. `onTranslate`
     reaches the engine through `engineRef.current`. Its cleanup is `setRendering(false)`, the keys, its listeners and
     the engine.
   - *The second effect* takes the player, `lastMinutes`, `commit`, the transport listener and the asset loader, and
     reaches the engine as `engineRef.current?.setSolarMinutes(…)`. Its cleanup is the loader, `assetRequest`,
     `disposePhysics()`, the player and its listener.
   - A render pauses playback first (`:140-144`). It now asks `playerRef.current?.playing` and, if so, dispatches
     `solstice:transport` with `{ action: "pause" }`, whose handler does the same three things (`:258-260`).
   - Two effects and not a null check on each line: one missed check is a blank page again.
4. **In the asset effect (`:290-309`)** drop the engine from the early return, call `engineRef.current?.setAssets(…)`,
   and always call `setAssetSizes`. When `engineRef.current` is null, ask the loader for
   `{ ...needs, impostors: [], materials: [] }`. The comparison with `assetRequest.current` still stops a late answer
   after the component is gone.
5. **Return the sentence** when `webgl` is false, after the last hook.
6. **In `Toolbar.tsx`** add the title as one constant, used by the six controls before their own title, and `!webgl` to
   their `disabled`.
7. **Docs.** `docs/getting-started.md:6`: "A browser with WebGL2 for the 3D view. Without it the plan, the scene tree
   and the inspector still work." In `corpus/wiki/architecture.md`, step 6 of the pipeline (line 103): what happens
   without WebGL, that the player and the asset sizes don't depend on the engine, and why there is no check beforehand.
8. **Try it in a browser**, both ways, as the acceptance says.

## Acceptance

- The page looks like the drawing: Chromium started with `--disable-3d-apis --disable-gpu`, 1280 x 800, dark. That shot
  and one in the light theme are in the `corpus/verify/` folder.
- In that browser no error reaches the page (Playwright's `pageerror` stays silent). three.js's own lines in the console
  remain.
- In that browser, with the API running: select a wall in the tree, change its thickness, undo, change it again, Save,
  and reload. The change is there. Put the scene file back afterwards. Draw a wall in the plan. Play the sun study.
  "Drop to floor" on a placement settles it.
- In a browser with WebGL nothing changed: the 3D view draws, an arrow drags a placement, G walks and flies again, and
  Play moves the sun. A render started while the sun study plays pauses it first, and Cancel ends the render.
- `viewport-drag.test.tsx`, `view-menu.test.tsx`, `shot-menu-focus.test.tsx` and `undo.test.tsx` pass unchanged.
- `npm run check` exits 0. Deploy step: `solstice`, web only (or `all`), the owner's.

## Outcome (2026-12-23)

Built in the commit ending (brief 47), as drawn. `Viewport.tsx` makes the engine in `startEngine`, which returns null only for three.js's "Error creating WebGL context"; the store's `webgl` then turns to `false`, the sentence takes the canvas's place, and the six toolbar controls are off with the reason on their title. The player and the asset loader have an effect of their own.

- Tests: `no-webgl.test.tsx`, 7 tests with the real engine and the real three.js. Six were red before the change, on three.js's own error. The seventh, a 3D view that fails for another reason, passed from the start and goes red when every error is caught. Each rule was broken once and a test failed each time.
- Without WebGL, in Chromium at 1280 x 800 with the API running on a copy: W-01 changed, undone, changed again, saved and still there after a reload; a wall drawn in the plan; the sun study played, paused and kept its time; `stove-hearth`, raised to 1.5 m, settled on the house's slab. No page error, and no impostor or library material was asked for. Pictures, dark and light: [verify/2026-12-23-no-webgl](../../verify/2026-12-23-no-webgl/).
- With WebGL, drawn in software: the 3D view is the same as before the change in every pixel, G walks and flies, an arrow drags a placement in one undo step, Play moves the light, and a render started during the study pauses it, keeps the time and ends on Cancel. The old code gave the same results up to Cancel, which timed out there on the slow software renderer.
- Not run: a finished render, and a real graphics card.
- The status line reads "16 assets loaded" where the drawing has "Greenhollow loaded": the drawing was made without the model sizes.

`npm run check` passes: 1329 tests in 77 files.
