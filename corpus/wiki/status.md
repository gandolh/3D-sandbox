---
summary: Dated snapshot (2026-11-02) of Solstice — what runs (three scenes, five packages, the API, the plan drawing), the audits of 2026-09-12 to 2026-10-01 and what they changed, the right-handed compass (2026-10-07), drawing the house in the browser (2026-10-27), the scene CLI (2026-11-06), what cannot be exercised on this machine, and what is open.
updated: 2026-12-29
---

# Status — 2026-11-02

`npm run check` is the gate and runs by hand.
Brief numbering restarted at 01 on 2026-11-02 (see [log.md](../log.md),
"Briefs reset"); brief 01 is open (2026-11-03).
Base UI is on 1.9.0, pinned exactly (brief 04, 2026-11-10).
The house style harness is in (brief 05, 2026-11-11): Prettier at width 120, typed ESLint, TypeScript 6.0.3, `check` and `check:fast`.
The API is in the estate's code structure (brief 07, 2026-11-11): `features/`, `plugins/`, zod route schemas, `check-structure` strict; see [decisions-api.md](decisions-api.md).
The web app's controls are on Base UI with a Light, Dark and System switch (brief 06, 2026-11-11); see [decisions-web.md](decisions-web.md).
The colour mode is kept under `solstice.theme`, carrying a bare `theme` over once (brief 08, 2026-11-26); ships with the next `node cli.ts solstice deploy`.
The viewport has a View menu, Current, No roofs or Blueprint, kept under `solstice.viewMode` and ignored by renders (brief 10, 2026-11-30); ships with the next `node cli.ts solstice deploy`.
What an unslop pass would change in the UI text and look is researched (brief 11, 2026-12-01, nothing changed): [ai-tells.md](ai-tells.md), with the Change rows in `todos/unslop-the-ui.md` waiting for the owner's go.
The floor no longer fights the grass: the terrain is cut under every slab that reaches the ground (brief 12, 2026-12-02); see [decisions-geometry.md](decisions-geometry.md). Ships with the next `node cli.ts solstice deploy`.
The viewport camera is a first-person free flyer: drag to look, WASD, Space up, Ctrl down, the wheel along the view, touch, a click selects on release, and Ctrl+W asks before leaving while Ctrl flies down (brief 13, 2026-12-02); see [decisions-web.md](decisions-web.md). Ships with the next `node cli.ts solstice deploy`.
A misspelled time zone is refused by the schema (brief 43, 2026-12-22). Ships with the next `node cli.ts solstice all`.
Another scene and New house ask before unsaved edits go, and so does a reload (brief 41, 2026-12-22). Ships with the next `node cli.ts solstice deploy`.
A drag that moves nothing leaves Undo and Redo alone (brief 42, 2026-12-22). Ships with the next `node cli.ts solstice deploy`.
A browser without WebGL keeps the editor: one sentence stands where the 3D view was, and the toolbar controls that need it are off (brief 47, 2026-12-23); see [architecture.md](architecture.md). Ships with the next `node cli.ts solstice deploy`.
An open page keeps its scene and its unsaved edits when a scene file changes under `npm run dev` (brief 44, 2026-12-24); see [drawing.md](drawing.md). Nothing in the live site changes.
Save downloads when the API is stopped, runs one at a time, and reads a file it never read before it writes over it (brief 45, 2026-12-24); see [drawing.md](drawing.md). Nothing in the live site changes.
A Save after one whose answer was lost goes on when the file holds what this page sent, and leaves any other change alone (brief 48, 2026-12-25); see [drawing.md](drawing.md). Nothing in the live site changes.
A bundled scene whose file the API can't read says so in the footer, and a file mended while the API runs is opened (brief 50, 2026-12-25); see [drawing.md](drawing.md). Nothing in the live site changes.
G switches between flying and walking: the walker stands on what is below the camera, goes through doors, stops at walls, jumps on Space and crouches on Ctrl, and the corner says Fly or Walk; picking a shot hands the keys back to the view (brief 14, 2026-12-02); see [decisions-web.md](decisions-web.md). Ships with the next `node cli.ts solstice deploy`.
The live site loads the models and textures: the web build ships what the bundled scenes use (41.8 MB, maps at 1k by sharp), and each scene loads only its own (brief 17, 2026-12-02); see [assets.md](assets.md), "Assets on the live site". Ships with the next `node cli.ts solstice deploy` from a checkout with `npm install` run and `assets-src/` downloaded.
Placed models draw in their own glTF materials, one mesh per part, and the build ships their textures at 1k, 18.1 MB in all (brief 24, 2026-12-02); see [assets.md](assets.md), "Assets on the live site". Ships with the next `node cli.ts solstice deploy`.
A scene document can say `veranda` (one row of square posts, a beam and knee braces) and `shed` (a lean-to roof sloping toward its `fall`), checked by lint (brief 18, 2026-12-02); see [decisions-scene.md](decisions-scene.md). Ships with the next `node cli.ts solstice deploy`.
Greenhollow's porch is a Banat prispă: 0.9 m plank walls on three sides with two gaps, five oak posts with braces under a clay-tile lean-to, a plank deck and a bench (brief 19, 2026-12-03). Ships with the next `node cli.ts solstice deploy` after `bash assets-src/download.sh`.
A material can turn its texture a quarter turn, `textureRotation` 0, 90, 180 or 270, in the box-projected UVs that both renderers read; the porch's boards turn 90 and stand upright, and its deck's planks run along the porch (brief 25, 2026-12-03); see [decisions-geometry.md](decisions-geometry.md). Ships with brief 19 in the same `node cli.ts solstice deploy`.
A room can take a floor finish (`Room.floor`, a face 1 cm above the slab) and the subject fitted fixtures in ten kinds drawn from the document, from kitchen units to a wc, with colliders and lint (brief 20, 2026-12-03); see [decisions-interiors.md](decisions-interiors.md). Ships with the next `node cli.ts solstice deploy`.
Greenhollow's living room, hall and kitchen are furnished: oak and tile floors, a masonry heater, the painted sofa, dresser and chairs, a brick-red rug and a sage kitchen run, ten new models (brief 21, 2026-12-03); see [assets.md](assets.md). Ships with the next `node cli.ts solstice deploy` after `bash assets-src/download.sh`.
A placement can tilt, `rotationX` -90 to 90 about its own x axis before its turn, with colliders on the tilted bounds and a Tilt field in the Inspector; Greenhollow's three carved plates hang face-out at 1.6 m on the wall between the chimney breast and the dresser (brief 26, 2026-12-03); see [decisions-interiors.md](decisions-interiors.md). Ships with the next `node cli.ts solstice deploy`.
Greenhollow's two bedrooms and the bathroom are furnished: oak and small-tile floors, a linen bed on the chimney breast with a nightstand and a wardrobe, the carved day bed with a desk and a bookcase, a bath, WC and basin, carved plates over both beds, three new models (brief 22, 2026-12-03); see [assets.md](assets.md). Ships with the next `node cli.ts solstice deploy` after `bash assets-src/download.sh`.
Letter keys on a focused closed select (the scene picker, the shot menu, the View menu) run its typeahead and no longer fly the camera; Space, Shift and Ctrl keep their rules (brief 27, 2026-12-08). Ships with the next `node cli.ts solstice deploy`.
The editor's plan view labels a room at the same point as the printed sheet, so an L-shaped room's name sits inside it (brief 28, 2026-12-08). Ships with the next `node cli.ts solstice deploy`.
A render draws at exactly the size asked for, a resize or the plan leaves a running one alone, and the viewport is fitted again when it ends (brief 46, 2026-12-24); see [render-performance.md](render-performance.md). Ships with the next `node cli.ts solstice deploy`.
The footer says "Render cancelled" at the press on Cancel or Escape (brief 52, 2026-12-25). Ships with the next `node cli.ts solstice deploy`.
A render cancelled while its scene is being prepared ends at the press: the overlay goes, the viewport is fitted and the worker is terminated (brief 53, 2026-12-25); see [render-performance.md](render-performance.md). Ships with the next `node cli.ts solstice deploy`.
Drop to floor stands a model on the floor finish or the rug under it, no longer 1 or 2 cm inside it (brief 55, 2026-12-25); see [decisions-interiors.md](decisions-interiors.md). Ships with the next `node cli.ts solstice deploy`.
Greenhollow's two front rose fields exclude the house's outer outline, so no shrub grows inside Bedroom 1 or in its front wall; the west field draws 8 shrubs, reshuffled (brief 29, 2026-12-08). Ships with the next `node cli.ts solstice deploy`.
A placed model's blended glass with no alpha source draws as clear glazing at 0.1 opacity and casts no shadow, so a picture frame shows its painting and the cooker's oven door shows the oven (brief 30, 2026-12-08); see [decisions-interiors.md](decisions-interiors.md). Ships with the next `node cli.ts solstice deploy`.
The printed plan sheet draws a porch: walls attached to the house join it, a wall below the cut is drawn as a seen outline with its gaps, and a veranda's posts as cut squares; Greenhollow's ground sheet shows its prispă and measures 15230 across (brief 31, 2026-12-08); see [drawing.md](drawing.md). The other sheets are unchanged.
The lowered rules and flags are back to the house defaults: `no-circular` is an error again (`SunVector` has its own module in `packages/solar`), the plan tools write no ref during render and the React compiler rules are errors there, and `packages/geometry` no longer declares the physics engine (brief 32, 2026-12-08). The tools behave as before.
The UI's messages and the linter's lost their em dashes, the HUD dot and the 8.5 px divider are gone, and a save with no API says "The API is not answering. Downloaded instead" (brief 33, 2026-12-08); see [ai-tells.md](ai-tells.md). Ships with the next `node cli.ts solstice deploy`.
A picture frame hangs over Bedroom 1's headboard in place of three plates, and the living room's three plates stand on the dresser's first shelf (brief 35, 2026-12-11); see [assets.md](assets.md). Ships with the next `node cli.ts solstice deploy` after `bash assets-src/download.sh`.
The checkbox, the animation slider and the solar scrub show their accent ring under Tab and none after a click; a slider thumb's ring keys on `has-focus-visible:`, because focus lands on the range input inside it (brief 36, 2026-12-14). Ships with the next `node cli.ts solstice deploy`.
`npm audit` reports 0, from 13: `zod` 4.6.7, `happy-dom` 21.0.4, and house-style 1.9.0 with `eslint` 10.17.0 and `typescript-eslint` 8.75.0. house-style's rule 18 also brought back the focus ring on the theme switch and the plan tools, though it could not be seen on the filled item; brief 39 fixed that (brief 37, 2026-12-14). Ships with the next `node cli.ts solstice deploy`.
The checked theme radio and the pressed plan tool draw their focus ring in `accent-ink`, so it shows on the fill; unfilled items keep the accent ring (brief 39, 2026-12-15). Ships with the next `node cli.ts solstice deploy`.
The repo builds and is checked on Node 26.15.0 with npm 11.21.3: `.nvmrc` names it, and `engines` asks for Node 26 and npm 11.21.3, so `npm ci` stops on an older Node (brief 38, 2026-12-14).
Drop to floor leaves X and Z as they were, to the last digit, when the model moved less than 1 mm along the ground (brief 59, 2026-12-27). Ships with the next `node cli.ts solstice deploy`.
A web app on another address than the API can save, with the file's version (brief 64, 2026-12-27); see [decisions-api.md](decisions-api.md). Nothing in the live site changes.
The version the API hands out belongs to the text it read or wrote, so a file edited by hand in that moment is not written over (brief 62, 2026-12-27); see [decisions-api.md](decisions-api.md). Nothing in the live site changes.
A Save or a New house that was written before its answer was lost, or before a 500, counts as the page's own at the next press (brief 63, 2026-12-27); see [drawing.md](drawing.md). Nothing in the live site changes.
A Save or a New house that the browser sent twice by itself counts as the page's own at the same press (brief 65, 2026-12-29); see [drawing.md](drawing.md). Nothing in the live site changes.
A scene file that is edited, deleted or put there by hand while the API writes the new text is not written over (brief 66, 2026-12-29); see [decisions-api.md](decisions-api.md). Nothing in the live site changes.
A finished render frees its texture array, the copied sun's shadow map and the lights' texture, about 440 MB for Greenhollow, so a queue of shots no longer fills the graphics chip (brief 58, 2026-12-27); see [render-performance.md](render-performance.md). Ships with the next `node cli.ts solstice deploy`.

## Where things stand

**It runs, it renders, and it is a place.** `apps/web` opens any of three bundled
scenes in WebGL2 — fly through, select, edit, relight, drop furniture onto the floor
below it, play a sun-path study, and path-trace a named shot or the whole shot
list unattended. Five packages behind it: `@solstice/schema` (document, Zod parse,
semantic linter), `@solstice/geometry` (document → three.js), `@solstice/solar`
(site + clock → sun, sky, light), `@solstice/physics` (derived colliders,
drop-to-rest) and `@solstice/animation` (headless track evaluation).
`apps/api` persists scenes over seven routes with files as truth and a
rebuildable `node:sqlite` index, and `@solstice/drawing` renders a measured
floor plan as SVG with no GPU. `npm run check` runs the whole suite; the count
is not repeated here, because a count in prose is the next number to drift.

**The scenes.** `greenhollow` is a smallholding — porch, vine pergola, garage,
hedges, walled front, kitchen garden, greenhouse, pond, orchard in rows.
`elmsgate` is a two-storey mid-terrace on a 6.5 m urban lot, authored to break
Greenhollow's assumptions; it is what proved `Subject.levels` really holds more
than one. `villa-carpathia` is the regression fixture.

**It runs on a real GPU.** Roughly a thousandfold over SwiftShader, but only
through X11 under WSL2 — see [running-on-a-gpu.md](running-on-a-gpu.md) for the
flags, and [render-performance.md](render-performance.md) for what a render
costs and why the denoiser ships off.

**The deploy is not this repo's work.** It lives in the `vps-deploy` estate and
is operated there by hand. Nothing in `apps/` or `packages/` waits on it.

## How it got here

Four audit rounds on 2026-09-12 — twelve lenses in all — produced 24 briefs,
plus four for the house and its drawings. The full ranked lists are in
[log.md](../log.md). All 28 were done by 2026-09-13.

An engineering audit on 2026-09-13 (performance, practices, structure) filed
ten briefs from 18 raw findings, plus one filed mid-run when `npm run api`
turned out not to start at all. All eleven were done the same day.

The repo gained a lint and format gate (Biome, replaced by Prettier and ESLint on 2026-11-11), CI (since removed, 2026-09-26 —
`npm run check` is now run by hand), a React testing
environment, `erasableSyntaxOnly`, and a wall-geometry cache. Greenhollow's
edit path went from **98 ms per keystroke** to **5.8 ms per committed edit**.
Measurements and the drop list are in [log.md](../log.md).

A further audit on 2026-09-20 filed eleven briefs, closed on 2026-10-01, all
with every fix verified by mutation. Two were data-loss or security: `POST`
could overwrite a hand-written scene, and a material slug could run shell
commands from `download.sh`. Several turned out bigger than filed: the impostor
bake was broken three ways, not one; the plan bug was live in Greenhollow's own
drawing; the drop probe needed a footprint grid, not just rotated corners. One
finding was smaller than filed: Chrome already coalesced the ARM fetches, so
what tripled was GPU uploads, not downloads. The committed download list was also stale, because nothing
checked material slugs; `material-slug-resolves` now does (2026-10-06).

A verification pass on 2026-09-13 re-read every acceptance criterion against the
code rather than against the outcome notes, and found **two that were not
actually met** — the scatter estimate agreed with the generator only for
rectangles, and the duplicate-id test exercised the wrong collision. Both closed. Worth
repeating on any batch of briefs closed quickly.

The suite went **255 → 389 tests** across that work, and the change in *kind*
matters more than the count: a shared `FIRES` registry that fails when a lint
rule is added without a test proving it fires; cross-package agreement tests in
`apps/web/test/`, the only workspace that can see both `geometry` and `physics`
and therefore the only place the duplicated computations could ever have been
caught; a contrast test that parses `styles.css` and computes WCAG ratios; a
shell test that lifts the real `fetch_one` out of the generated `download.sh`.
Several were verified by **mutation** — reverting the fix and confirming the
test goes red — rather than by inspection.

The first-paint bundle went **4 264 KB → 1 247 KB** raw, **1 474 KB → 349 KB**
gzipped, by deferring Rapier and the path tracer out of it.

**Software cannot make a real render on the current machine.** WSL2 with no
hardware GL: the browser reports no `KHR_parallel_shader_compile`, and the
path-tracing shader compiles slowly. The viewport, the generator and everything
headless are unaffected. Corrected 2026-12-25: this paragraph used to say that
nothing here can path-trace. In a headless browser the path tracer does start.
One run took 0.22 samples in 74 seconds
([running-on-a-gpu.md](running-on-a-gpu.md)), and one reached 0.333 of 256
samples (brief 47). A render of 64 x 36 pixels and 2 samples ended and
downloaded its image (brief 46). After a few samples the browser stopped drawing
frames, so no long render was seen.

The theme across the audit was one thing said three ways — this codebase's tests
asserted that output exists and is roughly the right size, not that it is
correct. Bounding boxes instead of directions, counts instead of associations,
silence on a good document instead of a finding on a bad one. Each fix attacked
that directly, and the impostor fix is the clearest case: a
bounding-box assertion could not catch it, so the test reads the **UVs** beside
the positions.

A second theme emerged while implementing, and is worth carrying forward: **four
times, a comment disagreed with the thing it described** — `overhang` meaning
three things in three scenes, the porch colonnade's missing south leg,
`roof-house`'s `ridgeBearing: 90` under a comment claiming the opposite, and the
physics cache's claim that keying on the revision "makes both impossible". Each
survived because a confident comment invites checking against your memory of the
design rather than against the code.

On 2026-10-07 the compass became right-handed: north is −Z and east is
+X, so the sun turns clockwise seen from above. The three scenes were mirrored
to keep their look, proven by renders, unchanged wall bearings and
byte-identical plans. Renders of the scenes are now the mirror images of
earlier ones, and the right way round.

On 2026-10-21 the owner chose to draw the house in Solstice, Revit-style, with
building parts only; on 2026-10-27 the plan view, undo, walls, openings, rooms,
floors and New house were built ([drawing.md](drawing.md)). Roofs come later.
On 2026-11-03 wall ends were mitred where walls meet, which closed the notch at
every outside corner in the mesh, the collider and the plan alike.

On 2026-11-06 a scene file became checkable outside the app:
`npm run solstice -- lint` and `plan`, over the `@solstice/scene-tools`
package that `npm run scenes` now shares, so a drawn scene with no builder
gets the same lint as a built one ([scene-tools.md](scene-tools.md)). No MCP
server yet.

The two unbaked conifers were dropped from villa's forest on 2026-10-06.

On 2026-12-25 the toolbar was made to fit a window of 1280 px, the narrowest the
editor is meant for: Context and Colliders went into the View menu, no button
breaks its words, and the scene picker alone gets narrower when room is short.

## Open

- **Roofs** cannot be drawn in the browser yet.
- **The app has no phone width.** At 390x844 the side panels keep their width and the viewport's canvas measures 0 px
  wide, so nothing of the scene shows (found 2026-12-02, while taking the floor shots).
- **Times and full renders need the real GPU.** A headless browser under WSL2
  falls back to software. There the path tracer starts and a tiny render ends,
  so starting, cancelling and the size of the canvas can be checked. The flags
  that reach the GPU through X11 are in
  [running-on-a-gpu.md](running-on-a-gpu.md).
