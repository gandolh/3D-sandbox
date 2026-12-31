# Log

## [2026-09-11] decision | Architecture and visual direction settled

Full grilling session before any code existed. Settled: parametric-semantic scene
document, imperative three.js on WebGL2, two fidelity tiers, files-are-truth
persistence, no LLM in the app, Darkroom visual direction. See
[wiki/decisions.md](./wiki/decisions.md) for the locked calls and their reasons,
and the design artifact at
https://claude.ai/code/artifact/e2be0838-6bae-4731-898e-6a1a77609d20
for the three UI directions that were compared.

## [2026-09-11] done | Brief 01 — Scene document schema and linter

Monorepo scaffolded (npm workspaces, exact pins, one lockfile). `packages/schema`
ships the Zod document schema, twelve semantic lint rules, `loadScene`
(parse → lint → throw), and TypeScript authoring helpers. `scenes/` holds the
reference scene `villa-carpathia`, authored in TypeScript and compiled to
canonical JSON by `node scenes/build.ts` — Node 24 strips the types natively, so
no `tsx` and no compile step.

39 tests pass; `npm run check` runs build → typecheck → test → scene build →
corpus lint as one gate.

Two traps worth remembering. Zod 4's `.default({})` hands back the literal value
**without re-parsing it**, so nested defaults never applied and every consumer read
`undefined` — `.prefault({})` is the one that parses. And `corpus/lint.sh` reported
clean while printing a failure, because its link check ran inside a pipe subshell
where the failure flag was lost; it now uses process substitution.

Brief: 01-schema-and-linter.md.

## [2026-09-11] done | Brief 02 — Geometry generator

`@solstice/geometry` compiles a scene document into three.js objects: wall solids
with openings subtracted via `three-bvh-csg`, extruded slabs, gable and flat
roofs, terrain, and a `context` tier of seeded `InstancedMesh` scatter, extruded
building masses and road ribbons. Returns a `THREE.Group` split by tier, per-tier
triangle statistics, and `dispose()`.

No WebGL context is created anywhere in the package, which is what makes the 22
new tests possible — including a raycast that proves an opening is genuinely cut
(a ray through the hole misses, a ray beside it hits) rather than inferring it
from a triangle count.

The two-tier decision is now measured rather than predicted: **321 subject
triangles against 10 896 of context**, and that is with proxy trees of ~38
triangles. Real Poly Haven models would make those same 284 instances 14–57
million.

Brief: 02-geometry-generator.md.

## [2026-09-11] blocker | Cannot push — no GitHub credentials on this machine

`origin` is `https://github.com/<owner>/3D-sandbox.git`, but there is no `gh` CLI,
no git credential helper, no `GH_TOKEN`/`GITHUB_TOKEN`, and no GitHub SSH key
(`~/.ssh` holds GitLab and VPS keys only; `ssh -T git@github.com` is denied).
Commits accumulate locally on `main`. Resolving this needs a human — a token, a
credential helper, or a deploy key.

## [2026-09-11] done | Brief 03 — Solar time

`@solstice/solar` resolves a site and a wall-clock moment into sun altitude and
azimuth, a scene-space direction vector, day bounds, and a viewport lighting
model. Timezone handling is two-pass so times near a DST transition resolve
correctly, with tests either side of the 2026-03-29 Bucharest boundary.

Two findings. **suncalc 2.0.2 differs from 1.x in both units and convention** —
degrees rather than radians, azimuth north-based clockwise rather than from
south. The remembered 1.x conversion would have put the sun in the wrong quadrant
while still looking plausible; reading the shipped `index.d.ts` caught it.

And **the canonical sun figures moved**: hand-computed 32.3° / 272.3° became
**32.949° / 271.654°** once refraction was accounted for. The artifact, the scene
and the regression test now agree on suncalc's numbers.

Brief: 03-solar.md.

## [2026-09-11] done | Brief 04 — Viewport and app shell

`apps/web` renders the reference scene: Vite 8, React 19.3, Tailwind 4,
`@base-ui/react` 1.8.0, and an imperative `SandboxEngine` that owns renderer,
camera, orbit and gizmo. React renders chrome only and never drives the loop.

Verified in a real browser rather than only by build output — and that caught two
bugs the build could not. `extrudePolygon` both mirrored footprints about X and
lifted solids by `base + height` instead of `base`, so every neighbouring building
mass floated a storey above the ground; and context masses had open gable ends you
could see through. Both fixed, with regression tests on the extrusion bounds.

`LintFinding` gained `entities` — the chain of ids enclosing its path, resolved
centrally in `lintScene`. The inspector had been filtering findings by grepping the
entity id out of the prose message, which worked and would have broken silently on
the first reworded error.

Brief: 04-viewport-shell.md.

## [2026-09-11] done | Brief 05 — Fastify persistence API

`apps/api`: seven routes, files as truth, a derived index rebuilt by rescanning.
Every write goes through `loadScene`, so a document with errors returns 422 and
the file on disk is untouched — verified live, not just in tests. Path traversal
is rejected at the id, which is the security boundary because the id becomes a
filename.

Uses Node's built-in `node:sqlite` rather than a native driver — see
[decisions.md](./wiki/decisions.md). Zero native dependencies matters more than a
stable API for a cache that can be deleted at will.

Two defects found and fixed on the way: `loadScene` let Zod's own error escape, so
a malformed payload returned 500 instead of 422; and the API's scene summary
computed scatter counts separately from the lint rule and got them wrong
(2 instead of 284). `estimateScatterInstances` is now one shared function.

Brief: 05-persistence-api.md.

## [2026-09-11] done | Brief 06 — Path-traced render

The feature the WebGL2 decision was made for. `three-gpu-pathtracer@0.0.24`
accumulates samples behind an explicit Render action, with BVH build progress, a
sample counter, cancel, and a PNG download at the shot's declared size.

Three failures, all found by running it rather than building it: `setSceneAsync`
needs a BVH worker registered first; the path tracer cannot sample the viewport's
`Sky` shader mesh, hemisphere light or gizmo helpers, so renders get a
purpose-built scene; and `scene.environment` must be an equirectangular texture
with readable pixels, which a PMREM render target is not.

That last one produced `skyRadianceMap` in `@solstice/solar` — a sky dome as
pure arithmetic over a `Float32Array`, testable without a GPU, replaced by a real
HDRI when assets land.

**It has only run on software WebGL** (0.22 samples in 74 s at 960 × 540). That
is an environment limit, not a measurement — but nobody has seen this on real
hardware, and the shot defaults are untested at speed.

Brief: 06-path-traced-render.md.

## [2026-09-11] done | Brief 07 — Physics as an authoring aid

`@solstice/physics` derives rapier colliders from the scene document and answers
two questions while someone is placing things: where would this land, and does it
overlap anything. Nothing it computes is persisted.

**Openings are cut out of wall colliders** — solid spans either side of a door,
a lintel above, a spandrel under a window. One box per wall would have made a
doorway impassable. Because openings are positioned along their wall by offset,
this is arithmetic rather than geometry, which is the semantic document paying
for itself.

Three fixes on the way: ray probes must run after the dropped body is removed, or
they hit it at time-of-impact zero; a floor slab and the ground beneath it are
coplanar so all ray hits are gathered and a named entity beats the terrain; and
rapier lets a settled body sink into what it rests on, so resting positions are
snapped to the probed surface.

Also fixed: the generator produced **nothing at all** for placements. They now get
proxy boxes, and the reference scene has three.

This completes the agreed sequence. All seven briefs done, 163 tests.

Brief: 07-physics-authoring.md.

## 2026-09-11 — The path tracer runs on a real GPU

Answered "can the agent browser use the GPU under WSL2": yes, but only headed.

Chromium enumerates GPUs through `/dev/dri`, which WSL2 does not have — it
exposes `/dev/dxg` instead, which Chromium has no concept of. So headless falls
back to SwiftShader silently, whatever GPU flags are passed. WSLg's X server on
`:0` already has Mesa bound to the `d3d12` driver, so a headed browser with
`--ozone-platform=x11 --use-gl=angle --use-angle=gl` inherits that context.

Measured on `villa-carpathia`: **3.2 samples/sec** against 0.003 on SwiftShader.
A 2,000-sample shot is ~10 minutes, not effectively never.

Wrote [wiki/running-on-a-gpu.md](wiki/running-on-a-gpu.md) and cleared the
warning in [wiki/status.md](wiki/status.md). No code changed — this was an
environment finding, not a defect.

## 2026-09-11 — Grilled the open questions; three briefs, and a rule that never ran

Two findings reframed the whole page.

**`asset-resolves` has never run on a real scene.** It only fires when
`knownAssets` is supplied, and the only callers that supply it are two tests. So
**eight of Greenhollow's thirteen asset slugs do not exist** — verified 404
against `api.polyhaven.com` — committed one change after the corpus note warning
about exactly that failure mode. A written-down rule that is never armed is not a
rule; it is a note.

**Poly Haven has no fruit trees, no roses, no fountain and no vegetable bed.** Of
521 models it offers three usable temperate trees, four shrubs, three planter
boxes and a few benches. An orchard of pines is not an orchard.

Settled: the manifest is generated by scanning and enforced by `check`; honest
substitution beats per-asset licence hunting; a schema version bumps on meaning,
not on addition. Also found that the path tracer already samples `alphaMap` and
`alphaTest`, so foliage cut-outs need no engine work — which is what made the
vine question a texture brief rather than a renderer one.

Briefs 10,
11 and
12 written. `decisions.md` passed the
200-line cap and split into stack and [scene](wiki/decisions-scene.md) halves.
Hip roofs and stairs parked — nothing is blocked on either.

## [2026-09-11] done | Published to the estate, and on the showcase shelf

Solstice now has a stack in `vps-deploy` (`stacks/solstice.ts`) and a kit on the
`showcase` gallery (kit 12, `/solstice`). Neither has been *run* yet: the deploy
is written and dry-run clean, and the showcase kit says so rather than linking a
page that does not exist.

**The client deploys; the API deliberately does not.** The obvious shape was
`WebServiceStack`, like atrium — a static client plus a containerized Fastify
service. It is the wrong one here, and for a reason that comes straight out of
[wiki/decisions.md](./wiki/decisions.md): scene files are truth, and the API is a
writer over them. Published unauthenticated at `/solstice-api`, `PUT
/api/scenes/greenhollow` from anybody on the internet overwrites the reference
scene. Authoring is a repo-time activity by design, so there is nothing a public
writer would be *for*. If it is ever wanted on the box it needs Ward in front of
it first, and then it is a different stack, not a flag on this one.

Nothing is lost by that. The client bundles the scene it loads and derives
geometry, colliders, sun position and the path-traced render in the browser, so
what ships is the whole editor and the whole renderer.

**One code change, forced by the deploy.** `Save` posted to a hardcoded
`/api/scenes/:id` and fell back to downloading the canonical file when the fetch
*threw*. Behind a Caddy sub-path with no API, that fetch does not throw — it
reaches the estate's 404 handler and returns a perfectly valid HTTP response, so
the fallback would never fire and the user would be told the API refused a save
it never saw. The base is now `__API_BASE__`, injected by `vite define` from
`SOLSTICE_API_BASE` (default `/api`, which is what the dev proxy expects). Empty
means *this build has no API at all*, which is a different thing from an API that
is down, and is checked before the request rather than after it. Verified against
the real sub-path artifact: `No API in this build — downloaded instead`.

Also confirmed end to end that the sub-path build is sound — `SOLSTICE_BASE`
drives `base`, `index.html` references `/solstice/assets/…`, and the built bundle
path-traces Greenhollow on the real GPU from a static file server.

## 2026-09-11 — Briefs 10 to 13: the scene stopped being grey boxes

Four briefs in one run, and the measurements mattered more than the code.

**The asset rule had never run.** `asset-resolves` only fires when `knownAssets`
is supplied and only tests supplied it, so eight of Greenhollow's thirteen slugs
did not exist. Armed in two layers, neither of which can evaluate to "off".

**Poly Haven's trees cannot be scattered.** `pine_tree_01` is 17.4 M triangles
and 905 MB at *every* resolution — resolution only ever described the textures.
So they are baked to angle atlases. Crossed quads rather than camera-facing
billboards, because a path tracer has no "the camera" to face: rays arrive from
every direction at once. That is the design the brief got wrong and reality
corrected.

**UVs had to be fixed before textures could help.** Boxes carry 0–1 UVs across
every face, so the first real texture would have stretched one brick across a
6.4 m wall. World-metre projection plus `Material.textureScale`.

**Loading the maps exposed two authoring lies.** `grass-lawn` pointed at a sand
texture and `plaster-lime` at a brick one; a green hex and a cream hex had hidden
both since the scene was written.

**The 2,000-sample default was worth about 45 minutes a shot.** Measured
convergence puts 300 within 1.8 RMS of 1,500. Budgets are 600. And the study
answered the denoiser question it was deferred behind: yes.

Bugs found only by running it: a placement dropped to the floor landed on its own
collider; the inspector claimed "proxy geometry" while showing a loaded model.
Briefs 10,
11,
12,
13 all closed. 207 tests.

## 2026-09-11 — Audited against the original brief; five briefs queued

Asked whether the goal was met. Mostly yes, and the audit found one real gap and
a handful of untruths.

**Met**: three.js in the browser, a Fastify API that `Save` writes through, every
version exact (only `engines.node` is a range), a parametric editor, physics
derived from the semantic document, solar time, and path-traced renders of a
house with its yard and its surroundings.

**The gap**: *animation time*. The opening request named `animejs`. The glossary
defines animation time. `Timeline.tsx` says the playhead "**is** a sun-path study
— the same tween an animation keyframe would drive". None of it exists:
`animejs` and `motion` are in no `package.json`, the document has no keyframes,
and the only `requestAnimationFrame` in the app is the render loop. The user
deferred a play mode to "later" during the grilling, so it is not a broken
promise — but the code claims to have built it. → brief 14

**Also found**: no render has ever run to completion, so `toBlob` and the
download have never executed (→ 15); `three-gpu-pathtracer` already ships a
`DenoiseMaterial` nobody wired up (→ 16); `xatlas-web` is an unused dependency,
`overview.md` still says the app and API are "not yet built", and there is no
README (→ 17); two trees are unbaked and the vine is thin from underneath (→ 18).

## 2026-09-11 — Briefs 14 to 18: animation, and the render that came out black

**The render that finally finished came out black.** Every render in this
project's life had been cancelled, so `toBlob` had never executed. The renderer
has no `preserveDrawingBuffer`, so the buffer is cleared before the next
compositing step and a `toBlob` issued a frame later reads nothing: 44 KB of
RGB(0,0,0) at 1920 × 1080, after fourteen minutes, with the correct image on
screen throughout. Captured in-tick now. The bake harness had set that flag
explicitly, with a comment; the render path never connected the two.

**Animation time exists.** Tracks of keyframes in the document, evaluated by a
pure `packages/animation`, driven by anime.js. The decision that mattered was
not in the brief: playback cannot go through the document, because `setSolar`
clones it, re-parses it, re-lints it and bumps the revision — and the viewport
regenerates the scene on a revision change. Sixty frames a second is sixty
rebuilds. The playhead drives the engine; the transport commits once, on stop.

**The denoiser made things worse.** Brief 12 predicted it would help, from sound
1/√N reasoning. Measured: RMS *rose* from 13.62 to 13.75 at 150 samples and
11.75 to 12.16 at 400. This scene is nearly all high-frequency material and an
edge-aware blur has little it can safely touch. It ships off. The same kind of
reasoning that produced that prediction produced the 2,000-sample default;
measuring settled both, in opposite directions.

Also: `xatlas-web` removed (imported nowhere), a README written, a duplicate
obsolete `Next` section deleted from status, `running-on-a-gpu.md` split at the
line cap, `apps/web` tested from one file to three, and the vine's clusters made
crossed quads so the canopy reads from underneath.

Deferred on purpose: baking `pine_tree_01` and `fir_tree_01`, at the user's
request to spend less machine time. 231 tests.

## [2026-09-11] done | A shot list you can leave running

Brief 19. `Render all` queues every declared shot in document order and says
what it will cost first — greenhollow's four shots are 2,400 samples, about 58
minutes at the measured 0.69 samples/s. `renderQueue` and `estimateQueue` are
pure and headless; the estimate scales by pixel count, because the rate is
per-pixel work and samples alone would call a 960 × 540 shot as slow as a
1920 × 1080 one.

**The end-to-end rewrote the design.** A two-shot queue reported "Rendered 2 of
2" and left **one PNG**. Chromium gates automatic downloads after the first from
a page and does it non-deterministically: the second sometimes never arrived,
once arrived ninety seconds late, the third onwards never — with no error, no
exception and no console message any of those times. The `<a download>` path had
been correct since brief 06 only because a single render needs exactly one
download; queueing is what exposed it.

Renders now write through a `FileSystemDirectoryHandle` picked on the button's
own click, where a failure throws. Verified at three shots: three files, 148–169
KB, real PNG signatures, three distinct cameras.

Also closed on the same pass:

- **The denoiser question is answered no**, and the reason is now on the record
  rather than left open: a trained denoiser earns its weights by rescuing low
  sample counts, and brief 12 measured 300 samples as within 1.8 RMS of 1,500.
  There is no low-sample regime here for it to rescue.
- **Corpus honesty.** `overview.md` still claimed the app could not animate,
  five briefs after it could. `status.md` claimed `git push` was blocked — it is
  in sync with origin — duplicated four paragraphs verbatim, and stopped its
  brief table at 07 with eighteen written. `lint.sh` passed clean throughout,
  correctly: it checks frontmatter, links, size and paths, and none of those is
  whether a sentence is still true.
- **The deploy could not be executed.** `/var/www` is root-owned and the
  Caddyfile install needs sudo with a password on the box; the dry run is clean
  and the two commands a human must run are in `status.md`. Worth noting the
  Caddyfile is estate-wide — installing it rewrites routes for all 18 stacks,
  which is a larger action than "deploy solstice" and belongs in a human's hand.

## [2026-09-11] done | A second scene, and the three bugs it found

Briefs 20 and 21. The open question after the audit was whether the document
format generalises or is quietly shaped like one smallholding. **It
generalises**: Elmsgate — a two-storey mid-terrace on a 6.5 m lot, party walls
on both boundaries, railed forecourt, walled rear yard — needed no new entity
type, and `Subject.levels` holding two things worked the first time it was
asked to. Every level in the project before it sat at elevation 0.

The value was not in the answer. It was in what looking at the result turned up:

- **Both gable builders wound the ridge-along-X branch backwards**, so the slope
  normals pointed into the building. The other branch is correct and no test had
  ever asserted a direction, so this had been true since the roof builder was
  written — and **Greenhollow's house and garage roofs, which both declare
  `ridgeBearing: 90`, have been inside out in every render of the reference
  scene**. Elmsgate's roof rendering solid black is what forced the chase;
  measuring the normals headlessly is what settled it.
- **`Run` built every fence as two rows of posts.** Right for a pergola or a
  colonnade — you walk through those and `width` is the span — and wrong for a
  railing, whose `width` is a thickness. `run-is-well-formed` had been warning
  "narrower than its own posts" all along, and the honest reading of that
  warning was that the geometry was wrong rather than the number.
- **`BuildingMass` had no ridge bearing** while `Roof` did, so a context
  neighbour always took the long-axis guess — wrong by ninety degrees for a
  terrace, and a row that could never line up.
- **An upper floor's slab z-fights through the facade** when drawn on the wall
  centrelines. A document error, not a generator one: ground slabs never showed
  it because they sit below grade.

A scene picker went in first (brief 20) so the second scene had somewhere to be
opened. It re-parses through Zod on every switch rather than trusting the
bundled JSON, and resets selection, shot and playhead — all ids into a document
that has just gone away. `villa-carpathia` is openable for the first time.

The lesson is the one this project keeps relearning, in a new place: **running it
catches what building it cannot.** Three of these four were invisible to the type
checker, to the linter that was actively warning about one of them, and to 248
passing tests.

## [2026-09-12] audit | What to do better: 26 findings, 14 real, 6 briefs

A five-lens audit — correctness, geometry/render performance, web+bundle
performance, structure/debt, coverage — run in parallel and then vetted by
re-reading or re-measuring every cited line. **26 raw findings, 14 survived.**
Five were dropped as locked decisions or non-issues, including one of my own:
"add a linter for floating promises" earns nothing here, because every
fire-and-forget site is already explicitly `void`-marked and `tsconfig.base.json`
is strict.

The headline is that **two independent lenses found the same live bug**, and it
is the third instance of one class:

- **Roads render black.** `buildRoad` winds its ribbon backwards, so every road
  normal is `(0, −1, 0)` — measured on the shipped build, and visible in the
  viewport as a pure-black road and alley against lit terrain. That blackness
  appears in screenshots taken during briefs 19 and 21 and was read both times as
  "asphalt is dark". The two gable builders had the same bug, found and fixed on
  2026-09-11. All three were invisible for the same reason: **the tests assert
  bounding boxes, and a bounding box is identical whether a surface faces the sky
  or the ground.** Brief 23 fixes the road and puts a shared facing assertion
  across every hand-wound builder.

The most severe finding was new, from the correctness lens:

- **Placement colliders are rotated in degrees and read as radians.**
  `colliders.ts:70` copies `placement.rotationY` — a `Degrees` document field —
  into a collider field that `world.ts` and the overlay both feed to three.js as
  radians, while the mesh path correctly calls `degToRad`. Elmsgate's bench sits
  at 180° and its collider at 180 radians ≡ 233°. `degToRad` is imported into
  that file and never called, and a test asserts the wrong value, pinning it.
  Brief 22.

The rest of the **Now** tier: a physics world cached without regard to asset
sizes, so a drop before models load poisons every drop after it (24); ~2 MB of
Rapier WASM and the whole path tracer in the first paint for features most
visitors never reach (25); 11.2 MB of source maps shipped to production against a
4.3 MB bundle (26); and **three of thirteen lint rules with no test proving they
fire**, plus `unique-ids` silently not covering `subject.runs` despite a doc
comment claiming completeness (27) — the same shape as the never-armed
`asset-resolves` that shipped eight invented slugs.

**Next**, real and recorded but not yet spec'd: sun positioning typed out twice
inside `SandboxEngine` where a comment promises the viewport and the render must
agree; `roof-covers-walls` applying `overhang` as slack in the direction that
lets an *undersized* roof pass; `POST /api/scenes` gating on the derived index and
so clobbering a scene file the index has not seen; the scatter estimate and the
scatter generator disagreeing for row fields, which is the triangle-budget guard
quoting a number the generator never produces; impostor materials never disposed;
`wallBearing` implemented twice with the `@solstice/geometry` copy dead; the
render queue's `startRender` outside its own try/catch; `prepareAsset`'s grounding
untested though `colliders.ts` depends on it in writing.

**Watch:** scatter instances computed twice per unbaked field · `dayBounds`
recomputed every animation frame · two merge helpers disagreeing on what to do
with missing normals · wall-rotation trig duplicated across geometry and physics
with nowhere shared to live · solar tests pinned to suncalc's own output rather
than an external ephemeris · no CI runs `npm run check`.

The pattern across the whole audit is one thing said three ways: **this codebase's
tests assert that output exists and is roughly the right size, not that it is
correct.** Bounding boxes instead of directions, counts instead of associations,
silence on a good document instead of a finding on a bad one.

## [2026-09-12] audit | Rounds 2–4: twelve lenses, twenty-one briefs

Three further audit rounds after the first. Round 2 took the lenses the first
pass skipped — security and resilience, dependencies and tooling, DX, and the
chrome as a product. Round 3 went deep on linter semantics and duplication.
Round 4 covered engine lifecycle, the scene documents, and test quality. Every
cited line was re-read or re-measured before it was believed.

**The single most valuable finder was engine lifecycle**, because scene
switching had shipped the day before and nothing had ever checked it. It found
that **every scene after the first renders with the wrong assets**: `loadAssets`
runs in a mount-only effect, `materialsFor(doc)` builds a map keyed by *that*
document's material ids, and `setAssets` stores it forever. Switch scenes and
only the ids that happen to collide resolve — for Greenhollow → Elmsgate that is
`asphalt-road` and nothing else. The path-traced render inherits the flat
materials, so an hour of GPU produces an untextured image. The same shape applies
to `setAssetSizes`, which is worse: a placement with no known size gets **no
collider at all**, so drop-to-rest falls through to the terrain.

I could not isolate that one in the browser — the asset load had already resolved
before the switch landed, and the differential test failed. It is proven by
construction and recorded as such.

**Security has one finding that is not the locked decision it resembles.**
`cors({ origin: true })` reflects any origin. The "API is unauthenticated on
purpose" decision covers *authentication*; it does not cover switching off the
browser's own same-origin protection. Without CORS a cross-origin `DELETE` fails
at preflight; reflecting the caller's origin permits it. Any page open in any tab
can enumerate and `rm` the scene files the project calls its source of truth.

**Two findings are about promises the code makes and does not keep.**
`writeSceneFile` argues in its own comment that validating before writing is what
makes "files are truth" safe — and then writes with a bare `writeFile`, so a
crash mid-write truncates the document and the next reindex silently drops it.
And `scatter-density-is-sane`, the only guard on document-driven geometry volume,
is `severity: "warning"` — so it cannot refuse a document, and the sampler's own
bound, `target * 40 + 1000`, scales with the number it exists to limit.

**The root cause behind six separate findings got its own brief (37).**
`geometry → schema` and `physics → schema`, and nothing may depend on `geometry`
— so anything the generator *and its checker* both need has nowhere to live and
gets copied. That is how `run-is-well-formed` came to hold a literal `2 * 0.08`
copy of the generator's `POST` constant: the rule is not checking the generator,
it is checking itself. Eight instances tabulated; two have already caused
visible bugs.

**Two findings are about this project's own honesty.** The documented quickstart
cannot work on a fresh clone — every workspace package's only entry is
`./dist/index.js`, `dist/` is gitignored, and `npm install` does not build. And
`scenes/` has no `tsconfig.json` and is absent from the root reference graph, so
1,200 lines of scene authoring — the part a human actually writes by hand — are
type-checked by nothing at all.

Accessibility was audited for the first time: the status line is **3.20:1 on
dark and 2.73:1 on light** against a 4.5:1 floor, nothing anywhere is announced,
severity is colour-only, and the render **Cancel** button sits behind every row
of the scene tree in tab order.

The theme from round 1 held all the way through, and widened. The tests assert
that output exists and is roughly the right size, not that it is correct — and
in one case (`colliders.test.ts:166`) a test asserts the **wrong** value
outright, which is why the degrees-vs-radians bug ships with `check` green.

## [2026-09-12] audit | The maths pass, and one finding that did not survive

The numerical round finished last, after dying twice on a quota limit. It ran the
built package code rather than reasoning about it, and it explicitly **cleared**
several things worth not re-litigating: `suncalc` really does return north-based
clockwise degrees; `skyRadianceMap`'s (u,v)→direction inversion matches three's
`equirectUv` to four decimals; `extrudePolygon` treats clockwise and
counter-clockwise footprints identically; `pointInPolygon` is standard PNPOLY;
and the impostor atlas slice wraparound is correct at 359.9°.

Three real findings came out of it:

- **Impostor quads are the wrong shape.** The baker renders a *square* cell of
  side `max(sx, sy, sz)`; the consumer builds a quad of aspect `max(sx, sz) / sy`.
  For `tree_small_02` that draws every tree at w/h 0.8874 instead of 0.9420 —
  5.8 % too narrow. For an asset that is not tallest in Y it is far worse: a
  `[6, 2, 6]` shrub draws 0.667 m tall instead of 2 m and floats above the
  ground. Latent only because the one baked asset is the forgiving shape.
- **The sun's Y-clamp lies to the sky dome but not to the environment map**, so
  below the horizon the viewport paints a sunset and the render of the same shot
  comes back black. The clamp protects the shadow light from a degenerate
  direction, which is a real need; it should not also be steering the dome.
- **Scatter seeds do not mix in the field id**, so two fields over one polygon
  that both omit `seed` place byte-identical forests. `runs.ts` already hashes
  the entity id for exactly this reason; the scatter tier skipped it. Same
  function also subtracts exclusion areas unclipped, so a straddling exclusion
  under-plants by 14 %.

**And one finding was refuted by checking it.** The pass claimed `boxProjectUv`
gives the +X and −X faces identical UVs, mirroring one of them. My first attempt
to check appeared to confirm the opposite — but that probe was wrong too: a box
corner is shared by three faces, so looking a vertex up by position alone returns
whichever came first. Re-run filtered by face normal, the ±X faces get **opposite**
u directions, and working through the camera basis for each face shows all four
run u left-to-right seen from outside. The projection is correct. Dropped.

That is twice in one day that a finder's quoted arithmetic did not survive
re-running, and once that my own refutation was as flawed as the claim.

Separately recorded in [open-questions.md](wiki/open-questions.md): **the scene's
compass is left-handed.** With +Y up and +Z north, a right-handed frame puts east
at −X, not +X. Everything downstream is internally consistent, so no scene is
wrong on its own terms — but a plan transcribed from paper is built as its mirror
image. That is a decision, not a bug fix, because changing it silently changes
what every existing scene means.

## 2026-09-12 — Two units and two lifetimes

The first two briefs off the audit queue, both live bugs, both the same shape:
**a value that meant one thing being read as another.**

**22 — degrees read as radians.** `deriveColliders` copied `placement.rotationY`
straight into `CuboidCollider.rotationY`. The document stores degrees; both
consumers — `quaternionFromY` and the viewport's overlay — read radians, and so
does the mesh the collider is meant to be shaped like. Elmsgate's bench sat at
180° with a collider at 180 **radians**. The conversion is one call, and
`degToRad` was already imported and never used.

The interesting half was the test. The old one asserted a bare `30`; changing it
to `degToRad(30)` would only have proved the implementation calls the function
the test calls. The new one turns the yaw back into a direction — a quarter turn
must send the box's local +X axis to −Z, under the rotation three applies to the
geometry for the same placement. Verified by taking the conversion back out: it
fails.

**39 — one document's names used for every document.** The material mapping is
the only thing that knows both the document's material ids and the library's
`<source>/<slug>` names, and it was built once, when the download resolved,
against whichever scene was open at that moment. The library and the view of it
had been given the same lifetime. Separating them is most of the fix:
`SandboxEngine` now holds `{ assets, materialsFor }` and resolves the view
inside `setDocument`. `setAssets` lost a parameter as a result — the caller no
longer has a document to pass, so it can no longer pass the wrong one.

`assetSizes` had the same shape and a quieter consequence: filtered to the first
document's placements, and `deriveColliders` skips what it has no size for, so a
later scene's bench got no collider at all. Now the whole library's sizes are
published and the document selects from them.

Confirmed in the browser — Elmsgate's pavement is textured, and `pavement-stone`
is an id Greenhollow does not have.

258 tests, `npm run check` clean.

## 2026-09-12 — The facing guard, and a fourth instance

Brief 23. `buildRoad` wound both triangles of every quad backwards, so every
road in all three scenes rendered pure black — visible in two earlier briefs'
screenshots and read as "asphalt is dark". Confirmed fixed in the viewport at
13:00: lit grey asphalt.

The brief's real subject was the class, not the instance. Three bugs have now
been the same bug, and all three survived a passing suite because **a bounding
box is identical whether a surface faces the sky or the ground**. So the
assertion now lives once, in `packages/geometry/test/normals.ts`, and reads
positions rather than the normal attribute — winding is what goes wrong, and the
normal attribute is downstream of it. Deliberately per-triangle: a signed volume
or a mean normal lets one inverted face hide behind fifty correct ones, which is
exactly how the gable bug survived.

Every hand-wound builder swept. Roads were broken; the two gable paths, the
extruder, the wall solid, all three run kinds and `mergeSimple` were clean and
are now pinned. `proxyTreeGeometry` flags six triangles that are the cylinder's
top cap — an interior face of a non-convex merge, a limit of the convexity
heuristic rather than a bug, and the guard now says where it applies.

**The fourth instance had no inverted triangle in it.** A pergola's climber is
crossed flat quads, on purpose, so foliage reads from any direction — and every
material this package builds is three's default `FrontSide`, which culls a
plane's back. So from under the canopy, which is where the approach shot puts
the viewer, the pergola showed sky through itself. The crossing existed
precisely to prevent that and the culling undid it.

Worth naming, because it widens the class: *a surface facing away from where you
are standing* is the bug. Backwards winding is one way to get there; one-sided
material on a two-sided surface is another. Fixed by cloning that one mesh's
material two-sided, and the test asserts nothing else became so.

263 tests.

## 2026-09-12 — The render path: who owns the GPU, and who frees it

Briefs 40 and 41, done together because they are the same file arguing with
itself about ownership.

**41 — who may start and stop a render.** `startRender` used to open with
`cancelRender()`, which nulled the session without awaiting it, so the outgoing
one reached its `finally` minutes later and resized the renderer, re-enabled
orbit and popped the gizmo back on screen in the middle of the new render. It
now refuses instead: a queue already exists a layer up, where it can show
progress and write each file as it lands, and a second invisible one could only
lose work quietly. Teardown of shared state moved to the engine and is guarded
by ownership — the session frees its own GPU resources and touches nothing it
does not own.

The scene picker, Context, Save and both Render buttons are disabled while a
render runs. `isRendering` finally has a caller, though not the one the brief
expected: it is still false when a second event arrives in the same tick,
because `startRender` runs inside an async block. The store's flag, set
synchronously, is what actually closes that window. Found by trying it in a
browser rather than by reasoning about it.

**40 — what a render leaves behind.** Upstream's `WebGLPathTracer.dispose()`
frees three things and leaves two large ones: both path-tracing materials, whose
uniforms hold the BVH, every triangle's attributes and one 1024² layer per scene
texture; and `_lowResPathTracer`, an entire second renderer that `dynamicLowRes`
keeps alive. Also fixed: the cloned render scene's instance buffers, the
engine's sky, selection box, shadow map and overlay on teardown, an exported
`disposePhysics` with no callers, and an `AbortSignal` that reached only the
first of twenty-odd fetches.

**Two things the brief got wrong, both found by doing it rather than reading
it.** `forceContextLoss()` unconditionally is wrong — it is permanent for that
canvas, React keeps the same canvas across a Fast Refresh, and it took the app
down on the first HMR update. And disposing before releasing ownership turned a
throw into a hang: `this.render` stayed set, the frame loop kept stepping a
half-disposed session at full rate, and the tab pegged a core. Ownership is
released first now, and the walk into library privates is wrapped.

**The measurement the brief asked for could not be taken, and that is recorded
rather than approximated.** This machine has no hardware GL; the path-tracing
shader's compile does not finish. What is measurable without a context is
measured in a test: nine disposable resources per material, **zero** of them
freed by `material.dispose()`, all nine freed by ours, none shared between two
materials — and an assertion on upstream's source that fails the day they fix
it, which is the signal to delete the workaround.

266 tests.

## 2026-09-12 — The fixture catches up, and `overhang` gets a meaning

Brief 42, the last of the audit's live bugs. Villa was written before two
decisions and never brought forward: its five textured materials declared
neither a dominant colour nor a texture scale, so a machine with nothing
downloaded rendered walls, roof, ground and road the same grey — in the scene
whose job is to exercise the whole schema.

The forest grew through all six neighbours. The fix is less about the exclusion
list than about there being **one** list: `NEIGHBOURS` is now read by both
`context.masses` and the scatter's `exclude`, since two hand-copied copies of
six rectangles is how they drifted apart. 284 trees → 260.

The old test asserted the instance count, which could never have caught this —
284 trees with two standing in a neighbour's living room is still 284. That is
the audit's recurring theme in one line, and there is now a test for the
property instead: no instance inside any mass's footprint.

**`overhang` was used three ways in three scenes**, which means it meant
nothing. Settled as *descriptive*: the least the declared footprint oversails
the walls on any side, which is the only reading consistent with `buildRoof`
building straight from the footprint. Making it generative was considered and
rejected for a real reason — one scalar cannot describe a mid-terrace, flush at
the party walls and eaved front and back, so generating from it would make the
schema unable to draw buildings it currently can.

That also exposed `roof-covers-walls` passing `overhang` to `boundsContain` as a
tolerance, loosening containment in the **wrong direction** — it permits a roof
smaller than its walls. Left for brief 27, recorded in the decision.

267 tests.

## 2026-09-12 — Greenhollow's house gets a plan

Brief 46, asked for directly: research what American and European domestic
architecture actually does, and give the house a big living room with a
fireplace, a kitchen, a bathroom and three bedrooms.

It had been four external walls around an empty box. Windows, two doors, no
rooms — every interior view was of a shed.

The two traditions converge, which is the useful finding. The **Banat village
house** organises everything around the *tindă*, an entry hall that reaches
every room and the attic, with a *prispă* down the long flank and the **gable
end to the street**. The **American Foursquare** puts four rooms around a
central core. Different century, different continent, same move: on a squarish
plan the central hall is the shortest circulation that still gives every room
two external walls. Both also put the hearth *inside* — a flue in the envelope
keeps its mass in the house, drafts better for staying warm, and comes out near
the ridge.

**The footprint had to grow, and that is the honest part.** 98 m² cannot hold
that programme: the arithmetic runs out at two bedrooms, and every layout that
fits three leaves a 25 m² living room, which is not "big". So the house went
11 × 10 → 11 × 12, southward — the porch holds the west, the garage the east,
the garden the north. 118.6 m², and the schedule closes to 118.7.

Fenestration follows the plan rather than the elevation: the front door is not
centred on the gable, because the hall is not centred either, and the
living-room windows are spaced about the living room's centre. A front symmetric
about a room it does not contain is the classic tell of a plan drawn
elevation-first.

**One old contradiction surfaced.** `roof-house` declared `ridgeBearing: 90`
under a comment claiming the gables faced the road and the garden. Bearing 90
faces them at the porch and the alley — the drawing had been the opposite of its
own description since it was written. Turning it to `0` is what the comment
meant *and* what the type wants: an eave over the porch, because a gable there
sheds its water down the veranda's open edge. That is the third time this week a
comment and the thing it described disagreed, after the `overhang` field and the
colonnade's missing leg.

No beds, no stove and no fireplace exist in Poly Haven, so the bedrooms and the
firebox are left unfurnished instead of proxied — the pond's absent fountain
decided that precedent. The hearth end gets two chairs and a table facing the
breast, because a masonry mass with nothing addressing it reads as a pier.

270 tests. The chimney test is the one that matters: there is no chimney
primitive, so its height is a literal that has to agree with a roof height
nothing computes for it.

## 2026-09-12 — Closing the audit: the last eleven briefs

`corpus/briefs/todo/` is empty. All 24 audit briefs (22–45) plus 46 are done.
Eleven closed in this stretch, in dependency order — 37 first because five
other briefs referenced its shape, then 45, 30, 43, 44, 27, 38, 24, 25, 35, 34.

**37 was the one that mattered most, and it found a ninth copy the audit
missed.** The dependency direction (`geometry → schema`, `physics → schema`,
nothing depends on `geometry`) is right and stays — but it left every
computation the generator and its checker both need with nowhere to live, so
each was copied into its checker. A checker holding its own copy of the
generator's constant is not checking the generator; it is checking itself.
`packages/schema/src/derive/` is the home, under two rules that keep it from
becoming a junk drawer: no `three` import, two callers in different packages.

Two of the nine had already diverged. The row-field estimate divided net area
by cell area while the generator walked a lattice over the bounds — 133 against
130 for a 40 m square. `run-is-well-formed` compared against a literal
`2 * 0.08` rather than the post the generator draws. The ninth, unlisted:
`apps/web/src/lib/entities.ts` held its own `wallLength` and `wallBearing` and
the Inspector imported *those*, so the panel and the viewport could describe one
wall two ways.

**The guards are the point, not the moves.** They live in `apps/web/test/` —
the only workspace that can import both `geometry` and `physics`, and therefore
the only place a test could ever have seen both copies. That no shared observer
existed is the entire mechanism by which these drifted, and it is why the audit
found them by reading rather than by a red build.

**45 needed a real primitive, not a patch.** Exclusions were subtracted whole:
a hole half outside its field removed the half that was never there, and two
overlapping holes removed their overlap twice. `polygonNetArea` is exact rather
than sampled — slab the plane at every vertex *and every edge crossing*, and
inside a slab the covered length is linear, so its midpoint value times the
width is the integral. Sutherland–Hodgman was the cheap candidate and was
rejected for requiring a convex clip polygon; an L-shaped field is in the tests
for exactly that reason. Seven hand-computed cases, all exact.

The other half of 45: `seed` defaulted to 0 and nothing else reached the RNG, so
two fields over one polygon that both omitted it placed every instance at
identical coordinates. `runs.ts` has hashed a run's id into its seed since it
was written, precisely so two pergolas could not collide; the scatter tier had
skipped it. Every instance in every scene has moved. Only the orchard's *count*
changed, 16 → 15, and it changed to what the generator was always placing.

**30 found a fourth unbounded input the brief did not list, and it was the one
that mattered.** Bounding `density` and bounding coordinates does not bound the
row lattice, because the lattice is built from their *ratio*: 1 000 m of field
at the minimum 0.1 m spacing is 10⁸ cells with every individual number in the
document looking entirely reasonable. `±100 km` is not a plausibility judgement
either — it is the float64 one: `1e15 + 0.001 === 1e15`, so a lattice stepping
by less than an ULP of its own start point never advances and never terminates.

**43 is the clearest case of the audit's central theme.** The baker renders a
square cell of `max(sx, sy, sz)`; the consumer built its quad from the
subject's own aspect, and those agree only when the subject is as wide as it is
tall. Every tree was 5.8 % too narrow, and a `[6, 2, 6]` shrub would have drawn
two thirds of a metre hovering 0.67 m up. **A bounding-box assertion cannot
catch it** — the old geometry's box was also 2 m tall — so the test reads the
**UVs** beside the positions. `v ∈ [⅓, ⅔]` is the assertion no position-only
check could have made.

**44 could not be fixed by handing the dome the truth alone.** Below the horizon
three's `Sky` drives its whole result from `sunIntensity(dot(sun, up))`, which
is 0 there, so the dome would have gone black while the environment painted dim
blue — two disagreements instead of one. `skyGradient` came out of
`skyRadianceMap` so both sides read one function; the viewport cannot afford to
build a 256 × 128 map once a frame while someone scrubs.

**27's deliverable is the `FIRES` map, not the thirteen tests.** One document
per rule, walked by `it.each(RULES)`; removing a key fails with *"no firing
document for X — add one to FIRES"*, and a key for a deleted rule fails too, so
the list cannot stop describing itself in either direction. Verified by removing
one. This project has been burned by exactly this once: `asset-resolves` was
registered and never armed, and eight invented Poly Haven slugs shipped.

Turning `roof-covers-walls`' tolerance round — brief 42's handover — immediately
failed two of Greenhollow's roofs, and **neither was a real finding**: a
footprint authored as `rect(7 - 0.4, …)` is `14.399999999999999` and missed an
exact `>=` by 2 × 10⁻¹⁵ m. The rule allows a millimetre now, with a test for the
float-noise case so nobody tightens it back.

**38 was measured by mutation.** Swapping `AssetLoader`'s key formula to
`${slug}/${source}` — the brief's own example — now turns three tests red.
Before, it turned none. 24 and 43 were checked the same way: revert the fix,
confirm the test goes red, put the fix back.

**25 halved the download twice over.** First paint went **4 264 KB → 1 247 KB**
raw and **1 474 KB → 349 KB** gzipped. Rapier needed a second entry point, not
just a dynamic import: the package index re-exports `world.js`, which imports
Rapier at module scope, and Rapier's module has side effects — so reaching
`deriveColliders` through the root drags the engine in regardless.

**35's brief had a conditional that turned out to be load-bearing.** A tone
quiet enough to read as ornament cannot also be legible body text, so
`--color-subtle` became a text tone (3.20/3.06 → 4.99/4.76 dark, 2.73/2.99 →
4.71/5.15 light) and `--color-faint` kept the old values for the one non-text
use. Guarded by a test that parses `styles.css` and computes the ratios, rather
than by the comment recording them.

**34's fix is a shell helper, so the test is shell.** It lifts the real
`fetch_one` out of the *generated* `download.sh` and runs it against `file://`
URLs, so it exercises the shipped text rather than a copy. Two of its eight
tests read the generated artefacts, because a single direct `curl -o "$target"`
slipping back in would restore the bug quietly for one asset.

ambientCG's sizes were in the API all along — `size` on every zip entry — and
`resolveAmbientCg` hardcoded `bytes: 0`. `totalBytes` was therefore 0, always
`<= HEAVY_BYTES`, so **the heavy-asset split was not running for one entire
source**. And `DOWNLOADS.md` printed "—" for those rows, which reads as *small*
rather than as *unknown* — which is exactly how it went unnoticed.

**255 → 389 tests.** The second theme of the week, now at four instances: a
comment disagreeing with the thing it describes — `overhang` meaning three
things in three scenes, the colonnade's missing south leg, `roof-house`'s
`ridgeBearing: 90`, and the physics cache's claim that keying on the revision
"makes both impossible". Each survived because a confident comment invites
checking against your memory of the design rather than against the code.

One finding captured rather than fixed: a drop reports *"settled on nothing"*
when it settled on a slab (`corpus/todos/drop-reports-settled-on-nothing.md`).

## 2026-09-13 — The yard, the rooms, and a drawing

Three briefs from one request: pave the ground people walk on, give the plan
rooms, and produce a real floor plan. Plus a verification pass over yesterday's
eleven, which found two acceptance criteria that were not actually met.

**The verification pass is the part worth repeating.** Reading the outcome
notes would have said everything was done. Checking the *code* against the
*criteria* found that brief 45's "the same number for every arrangement" held
only for rectangles — an L-shaped row field quoted 130 against 100 placed — and
that brief 27's "a duplicate run id is an error" had been tested with a run
colliding with a *wall*, which passes on the old rule too. Both are now closed,
and 45's fix moved the row placement into `schema/derive` so the estimate walks
the lattice the generator walks rather than approximating it.

**47 — the gate became two gates.** The layout problem was not the paving, it
was that one 4 m opening made the car and the person share an entrance, so
either the drive swung around the vine walk or the walk crossed the drive. The
Banat answer is the *poartă mare* and the *portiță*: a carriage gate and a
pedestrian wicket. The wicket lands on the house's own axis at x = 1.2, which
was already the front door's centreline and the vine's; the carriage gate sits
east at x = 6.0, on the line a drive needs to reach the garage. Neither route
crosses the other at any point between the road and its destination.

Brick where people go, gravel where cars go — and the material argument is not
taste. Banat yards are paved *"with brick and stone, for letting the earth
breathe, and not by cement, which brings dampness to the houses"*: a
permeable-paving argument made long before the phrase existed, and a real
constraint for a house with no damp course. Herringbone because courses at 45°
to travel spread a wheel load instead of letting one paver rock.

The facing guard caught an inversion in `buildPaving` before it was ever looked
at — the first time that file has caught a bug in *new* work.

**48 — rooms found a door that had been walled up since brief 46.** The chimney
stood from x −0.4 to 1.0 on the `DAY` line; `d-living`, the only door into the
living room, spans −0.3 to 0.9 on that same line. A 1.4 m masonry mass was built
across **100 % of the 1.2 m door**. Nothing had caught it because nothing in the
document knew there was a room on either side of that wall — which is exactly
what `Room` is for, and it surfaced while working out the living room's polygon.

The computed schedule also put brief 46's hand-worked "118.6 m²" at 119.7, and
showed a single **12.2 m² "bathroom"** — twice what a bathroom is, in a house
with nowhere to keep food. It is a 7.3 m² bathroom and a 4.4 m² larder now,
split north–south so both keep the east wall and neither loses its window.

Brief 27's arming guard fired on `rooms-are-habitable` the day after it was
built, on a rule it had never seen. That is the difference between a mechanism
that works and one that works in principle.

**49 — a drawing, and it had to be a section.** A camera pointed down gives a
roof; hiding the roof gives wall tops. `packages/drawing` cuts at 1.2 m and
renders SVG with no `three`, no DOM and no GPU — and the payoff is that every
convention can be asserted. At 2.5 m nothing is cut, the doors become dashed
thresholds, and the swing count drops to zero: that test *is* the difference
between a section and a top view.

Two graphic faults that only looking could have found. The ISO weight hierarchy
inverted itself, because at 1:100 a 120 mm partition is 1.2 mm on paper and a
0.7 mm stroke each side leaves no fill — partitions solid black, external walls
grey. And choosing which building to draw by wall connectivity **silently lost
six of ten doors**, because a partition shares a corner with nothing; it is
picked by enclosed area now, then every wall inside it adopted.

**400 → 426 tests.** Three new entities — `Paving`, `Room`, and a drawing
package — and two of them found real bugs in the existing plan within minutes
of existing. That is the argument for making implicit things explicit: not that
the model is tidier, but that a thing with a name can be checked.

## 2026-09-13 — A box does not rest on its middle

The one open todo, closed. `dropToRest` reported *"settled on nothing"* for a
placement that had plainly come to rest, and the cause was one line of intent:
`surfaceBelow` cast a **single ray from the box's centre**. It could only find
what was under the middle, so anything supporting a corner was invisible.

It probes the footprint now — centre plus four corners, inset 20 mm so an edge
ray does not skim past. All five share one origin height, which makes the
smallest time-of-impact the highest surface, which is the thing the box is
resting on.

**Why this was a real bug and not a theoretical one** is worth keeping: a
placement collider carries a `rotationY`, and a rotated box occupies more
ground than its own sides. Greenhollow's armchairs are 0.78 × 0.83 turned 152°,
so their footprint is about **1.08 m** — 38 % wider. Sitting them 1.05 m from
the coffee table looked like clearance and was not.

Which is how the fix earned its keep twice. With the probe working,
`table-hearth` came back as *"settled on chair-hearth-e"* — true, and a layout
fault introduced by brief 48's chimney move. The chairs are 1.45 m apart now.

The diagnosis was worth the detour: the numbers said nothing was under the
table (three colliders, tops at 0.00, 0.45 and one muted), and the trace said
it stopped dead at y = 1.051 with velocity 0. Those two facts could not both be
true of an axis-aligned world, which is what pointed at the rotation.

430 tests.

## 2026-09-13 — Audit: performance, practices, structure

An `improve` survey across five lenses. **18 raw findings, 10 vetted** —
briefs 50–59. The drop rate is the interesting number: this codebase is in good
shape, and most of what was dropped was dropped because it was *already
deliberate*.

**Dropped, and worth recording so nobody re-finds them:** dependency hygiene is
clean (no version drift between workspaces, every pin exact, `npm audit` 0
vulnerabilities); `tsconfig.base.json` is already stricter than most repos carry
(`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
`verbatimModuleSyntax` all on); the build is 3.2 s cold and 0.2 s warm, 430
tests in 1.6 s; `SandboxEngine`'s 676 lines are the cost of a locked decision
and the debt finder declined to report them for want of a concrete failure;
`corpus/lint.sh` correctly propagates failure; `SceneTree`'s per-row
subscription is right.

**The two that matter most were both invisible from the outside.**

`Field` — the numeric input behind *every* editable property — has a prop named
`onCommit` wired to React's `onChange`. It fires on every character. Each
character runs `structuredClone` of the whole document, a full Zod re-parse, a
full re-lint, and a **full scene regeneration**. Measured on Greenhollow: parse
1.1 ms, lint 1.6 ms, generate **98 ms**. Typing a four-digit value is ~0.4 s of
blocked main thread, and the intermediate values are committed as real
documents — typing `150` briefly commits a wall of length 1.

And dragging a placement does nothing at all. The gizmo attaches to anything
selected — `findMesh` matches `endsWith(":" + id)` and placements are named
`placement:<id>` — but `onTranslate` searches only `level.walls`, and
`translatePlacement` does not exist anywhere in the repo. `editDocument` bumps
the revision regardless, so the scene rebuilds from the unchanged document and
the furniture snaps back. The app spends 98 ms precisely undoing the user's
drag.

**The measurement that surprised me** was where scene-generation time actually
goes. Not the CSG, which is the expensive-looking part: all 23 walls with 25
opening cuts come to 25 ms. `pergola-vine` alone is **39 ms** — 40 % of the
whole build, one entity, more than every wall in every building combined.
Removing just its climber takes it to 0.6 ms. `canopy()` allocates two
`PlaneGeometry` per leaf cluster, merges them, translates, and disposes them —
4 260 allocations for 2 130 clusters.

A prototype settled the fix rather than guessing at it: one shared crossed-quad
geometry plus an `InstancedMesh` of 2 130 matrices is **0.5 ms against 49 ms**,
a 98× reduction, for the same 8 520 triangles and the same single draw call.
Strictly better, and it is the pattern `buildScatterMesh` already uses.

**The practices gap is narrow but sharp.** No linter, no formatter, no CI, and
no React testing setup at all — so all eight `.tsx` files have zero tests,
including everything briefs 35 and 36 built for keyboard and screen-reader
access. Brief 24's outcome already said it out loud: *"verified by reading;
there is no React renderer in this project's test setup."* That sentence was
the finding.

Ranked Now → Next rather than by severity: 50, 51, 52 are live and cheap;
53–57 are gates that do not exist; 58 is small waste; 59 — regenerating the
whole scene for a one-entity edit — is the structural one, and is deliberately
last because 51 and 52 remove most of its pain without touching the design.

## 2026-09-13 — Briefs 50–60: the audit, executed

All eleven closed, including one filed mid-run. Two themes are worth carrying.

**Measuring before building changed the work twice.** Brief 59 was specced
against a 98 ms rebuild; by the time it came up, 51 and 52 had made it 32 ms
without touching the design, so I re-measured — and found the remaining cost
was *concentrated*, not spread: 23 of 28 ms is wall CSG, 82 %, across the 11
walls carrying openings. That turned "cache derived geometry" into "cache
walls", which is a far smaller and safer change. Prototyping the key before
designing it settled the rest: `JSON.stringify` of a whole wall costs 0.02 ms
against 20 ms of CSG, so the generic whole-value key that brief 24's lesson
demands is also simply the cheap one.

**And measuring badly nearly put a wrong number in the record.** Timing an edit
through the automation channel gave 585–744 ms. With `PerformanceObserver` the
synchronous commit is **5 ms** and the longest task **61 ms**. The first figure
was the tooling; I nearly wrote it down as the app.

**The clean-clone test caught a defect that all the local checks missed.**
Brief 56's CI verification was done by actually cloning and running `npm ci`,
and it failed: `biome: not found`. Biome had been installed into
`node_modules` during brief 53 but never reached `package.json` — a
`git checkout -- .` while I was comparing formatter widths reverted it, and
`npx` kept working off the surviving `node_modules`. **A clean checkout had no
linter at all.** Same lesson as brief 33's README: verify by running.

**The linter found three pieces of dead code, two of which I had written that
same day** — `CANOPY` orphaned by 52's instancing, `gross` orphaned by the
verification pass. Tooling earns its place fastest on the author's own fresh
mistakes.

**`erasableSyntaxOnly` was not a guard; it found seven live parameter
properties**, one of them in `apps/api`, which is run straight from source by
`node --watch src/server.ts`. That thread then led to brief 60: `npm run api`
did not start **at all** — Node's type-stripping does not remap a `.js`
specifier onto a `.ts` file, and `--watch` kept the dead process alive so it
looked healthy. The README had documented the command throughout.

**Two user-facing bugs, both invisible from outside.** Dragging furniture did
nothing and snapped back, because the gizmo attached to anything selected while
`onTranslate` searched only `level.walls` — and `editDocument` bumped the
revision regardless, so the app spent 98 ms undoing the drag. And `Field`, the
input behind every editable property, had a prop named `onCommit` wired to
`onChange`: every character cost a clone, a re-parse, a re-lint and a full
rebuild, and typing `150` briefly committed a wall of length 1.

**The interface has tests now.** Two vitest projects split by what a test
needs, with the file extension as the convention. Escape-cancels-a-render is
asserted at last — brief 36 had to record it as unverified because this machine
path-traces at 77 s per sample.

**430 → 459 tests.** Greenhollow's edit path: 98 ms per *keystroke* → 5.8 ms
per *committed edit*.

## 2026-10-01 — Briefs 61–71: the 2026-09-20 audit, executed

All eleven closed, each fix verified by mutation (revert the fix, watch the new
test fail). **459 → 513 tests.** Three things are worth carrying forward.

**A mutation can be impossible to catch the way it was asked for, and that is
a design signal.** Brief 66 asked for tests that fail when the dropped body
loses its rotation. With the probe's angle passed separately, they could not
fail: the rays snapped the box onto the right surface whatever the body did.
Reading the yaw off the body made the requirement testable and the code more
honest. Brief 68 was the other kind of case: an identical copy of `wallAngle`
cannot be told apart from a call, so the mutation was the real future instead,
with the compass flipped and the copy left behind.

**Briefs were wrong in both directions, and only running things showed it.**
65 was filed as one wrong path; executing it found three defects in series (the
server did not start, the page's upload was refused, then the path). Any one of
them alone would have hidden the other two. 67's bug was live in Greenhollow's
own plan (`w-e2`), under a test that counted it. 69 said the ARM file was
fetched three times; Chrome's resource timing shows one request per file. What
tripled was `Texture` objects and GPU uploads (36 → 26), and wall-clock did not
move.

**Generated files drift too, when nothing checks them.** Rerunning `npm run
assets` for 62's before/after showed the committed `DOWNLOADS.md`,
`download.sh` and `verified.json` all missing greenhollow's
`PavingStones137`. Its material slug was never checked against anything,
because `asset-resolves` covers models only. Filed as a todo rather than
widening 71.

Also found in passing: `apps/web` tests import packages from `dist/`, so a
source mutation needs `tsc --build` before those tests can see it.
`npm run check` already builds first.

## 2026-10-06 — Material slugs are checked

Closed the todo filed during brief 62. The new lint rule `material-slug-resolves`
checks each textured material's `<source>/<slug>` against `knownMaterials`, which
`scenes/build.ts` fills from `verified.materials` plus the downloaded manifest.
Before this, `verified.json`'s `materials` list was generated and read by nothing,
and an invented material slug built clean and rendered as its `baseColor`.

The rule is in the `FIRES` map, so it cannot sit unarmed the way `asset-resolves`
once did. On the real case: removing `ambientcg/PavingStones137` from
`verified.json` makes `npm run scenes` fail on greenhollow's `brick-paving`.
`npm run check` is clean.

## 2026-10-06 — Two open questions answered by the owner

The compass: fix it, and mirror the three scenes so they look the same as
before. Specified as brief 72 (+X east, −Z north; positions and Y rotations
mirror, compass bearings and `northOffset` keep their values, footprints need
their winding reversed).

The conifers: dropped from `villa-carpathia`'s scatter rather than baked. The
forest already rendered as `tree_small_02` alone. `npm run assets` no longer
lists the 1.4 GB of pine and fir downloads. Tests pass (519).

## 2026-10-07: Brief 72, the compass matches the world

North is −Z and east is +X, so the sun now turns clockwise seen from above. The
three scenes are mirrored in source and look as they did. **519 → 546 tests.**
Three things are worth carrying forward.

**A mirrored scene seen by a mirrored camera renders the mirrored picture.** So
"the before and after renders match" means the after image matches the before
image flipped left to right. Unflipped they differ by 50 to 66 RMS; flipped,
they sit near the noise floor of two before renders. The old renders were the
mirror images: a camera facing north had west on its right.

**The brief's recipe was wrong twice for this code, and both were caught by
asking what reads the data.** Reversing footprints would have renumbered walls
and moved every opening, while nothing in 3D reads winding; the one reader was
the plan's door swing. Negating yaw would have turned the hearth chairs away
from the fire: the models are symmetric left to right, not front to back, so
their mirror is a half turn, 180° − θ.

**A sampler's anchor is a hidden convention.** Scatter drew from `minZ`, which
silently meant "the south edge". After the mirror it meant the north edge, and
the redraw put a tree in front of Villa Carpathia's main camera. Drawing from
`maxZ` reproduces all 296 instances exactly. The pergola's vine has the same
kind of anchor (its own left) and was left alone: its leaves come out reflected
about the centreline, at the same density.

The proof without pixels was stronger than the renders: the rebuilt JSON is
the old JSON mirrored by rule, all 38 walls keep their bearings, and every plan
SVG is byte-identical. The drawing, `setWallBearing` and `rect()` each carried
the old sign. The path tracer, physics cache and viewport did not.

## 2026-10-09: Brief 73 filed, and one unconfirmed finding captured

Found during the README refresh; nothing fixed. Brief 73:
at 1440×900 the plan sheet overruns its pane and paints over the timeline, because `PlanView`'s outer div
is not a flex column, so `Scroll`'s `min-h-0 flex-1` never bounds it. Captured as a todo, not a brief:
the scene staying on proxy shapes after an early solar seek
was seen once under SwiftShader (12,354 triangles, fixed by reload) and has no confirmed cause, so
reproducing it is its first step.

## 2026-10-19: Brief 73 done, the plan pane scrolls

Brief 73: `PlanView`'s outer div is now a
shrinkable flex column (`flex min-h-0 flex-col`), so `Scroll`'s `min-h-0 flex-1` bounds the sheet to the
pane and the wheel scrolls it. Before the fix, at 1440×900, Elmsgate's 1176 px sheet grew its scroll
root to 1224 px and covered the timeline at every sampled point; after, the root is the pane's 713 px and
the timeline and footer are clear.

**The brief named the wrong scene.** Villa Carpathia's plan is wide, so `max-w-full` scales it below the
pane height and it does not overflow at 1440×900. Elmsgate, long and narrow on a 6.5 m lot, is the one that
reproduces the bug; Villa was checked at 1440×640, where it does overflow and now scrolls.

**agent-browser's `mouse wheel` ignores the pointer.** Every wheel event arrived at (0, 0), on the
header, after `mouse move` and after `hover`, so the wheel looked broken in every panel. The wheel and
the scrollbar drag were checked with Playwright's `page.mouse` instead, which aims the wheel where the
pointer is.

## 2026-10-19: Brief 74 filed, a decision on CADCraft

The owner asked whether to fork CADCraft (storytold/cadcraft) and build house drawing in it, or take
what we need from it. A read-only clone showed a 2D AutoCAD clone in Rust and egui: about 194k lines,
MIT OR Apache-2.0, no 3D (2% on its own roadmap), no walls or openings, and growing 3.4x in nine days
with 311 open PRs. Brief 74 compares four
routes: fork it, use it beside Solstice through DXF, lift its small crates, or build the CAD
conventions into our own editor. It recommends the last, with a DXF import later. The owner decides;
the last route needs the "no freehand CAD drawing tools" line revisited. Nothing was built.

## 2026-10-21: decision | Brief 74 settled, the browser draws building parts

The owner picked route D only: build the CAD habits into Solstice's own editor, no fork and no DXF
import. Asked what architects actually use, the answer was Revit and ArchiCAD, which draw with
building parts rather than lines, the same model Solstice already has. Two lines were revisited and
recorded in [decisions.md](wiki/decisions.md#the-browser-draws-building-parts-never-free-geometry):
the browser may now draw walls, openings, rooms, slabs and roofs but never free geometry, and a house
started in the browser lives only as its scene JSON, saved through `apps/api`.
[overview.md](wiki/overview.md) no longer says the browser does not originate scenes.

## 2026-10-21: briefs | 75–79 filed, drawing the house in the plan view

Brief 74 moved to `done/` with the owner's
choice in its outcome. Five build briefs follow it, in build order:
75 a plan view in world metres to draw in,
76 undo and redo over whole-document snapshots,
77 the Wall tool with snapping and typed lengths,
78 doors, windows, rooms and floors, and
79 New house plus a scene picker that reads
the API. Roofs are left for a later brief.

Two facts from the code shaped them. The web app opens only the three scenes bundled at build time,
so 79 has to teach the picker to read `GET /api/scenes` before a drawn house can be reopened.
And `planSvg` throws on a level with no walls and refits its sheet to the walls on every call, so 75
builds a new surface and keeps the 1:100 drawing beside it as the sheet. The glossary gained
builder, drawn scene, plan view, sheet, tool and free geometry, and now says that "plan" has three
meanings.

## [2026-10-23] maintenance | The proxy-shapes todo is dropped, unreproduced

The owner dropped the scene staying on proxy shapes after an early solar seek,
seen once on 2026-10-09 and never reproduced. It moved to `todos/done/` with a note; its
steps and leads stay there in case it comes back.

## 2026-10-27: build | Brief 75 done, a plan view to draw in

Brief 75: Plan now opens an SVG in world metres on white, with
a grid that thins as you zoom out, wheel zoom about the pointer, middle or Space drag to pan, Fit, a level
picker (Elmsgate's upper floor is reachable for the first time) and a pointer readout. Clicking a wall, an
opening or a room selects it. The 1:100 sheet moved behind a Sheet toggle and draws the chosen level.

**The sheet and the plan view draw the same marks.** `wallSolids` and `openingMark` moved out of `plan.ts`
into `packages/drawing/src/linework.ts`; fixtures written before the move hold `planSvg` byte-identical on
all four levels. Checked in Chromium through Playwright on port 5181: a wheel notch kept the world point
under the pointer to four decimals, and hovering W-02's ends read its `start` and `end`.

**The readout is not in the app footer.** That footer is a polite live region, so a coordinate there would be
announced at every pointer move. It has a strip of its own at the foot of the plan view. Selecting an opening
or a room works, but the Inspector has nothing to show for one yet: `findEntity` does not resolve them.
549 → 584 tests.

## 2026-10-27: build | Brief 76 done, undo and redo

Brief 76: `editDocument` keeps the documents it replaces, up to 100,
each named by its edit ("Move table-garden", "Change W-01 thickness"); Ctrl+Z and Ctrl+Shift+Z or Ctrl+Y
walk them, and so do two new toolbar buttons. Edits that fire per input event fold into one step by group:
the sun slider, the paused playhead scrub, and each Inspector field.

**A range input is not a text field.** The keys stand aside in text fields so a field undoes its own
typing, but after a drag of the sun slider focus is on the slider, and Ctrl+Z there must undo the drag.

**A history step is cheap:** 100 Greenhollow steps held about 7 MB of heap in Chromium and 10 MB in Node,
so the cap of 100 is not about memory. In the browser, a gizmo drag, a thickness edit and a slider drag
undid in reverse with the mesh and the plan following each, and redid in order.

A check-script note: Vite serves a module edited after the dev server started with a `?t=` query, so
`import("/src/state/store.ts")` from the page then gets a second store. Restart the server before driving
the app's store from a script.

## 2026-10-27: build | Brief 77 done, the Wall tool

Brief 77: pick Wall, click points, and each pair becomes a wall, one
undo step each. Snapping shows a marker and a word (End, Middle, On wall, Grid, or a 15° angle), Shift
holds ortho, and typing a number opens a length field that takes "4,2". Grips on a selected wall drag a
shared corner as one, and Delete removes the wall.

**Exact corners come from three rules, each tested:** a new wall starts at the last point's own numbers,
an end snap returns stored coordinates untouched, and compass directions are exact unit vectors, because
`Math.cos(π/2)` is not zero. In the browser the 8 × 6 m acceptance box came out with every corner shared
exactly, and survived Save, `GET` and reload unchanged (API on a temp copy of `scenes/`).

**The typed angle is a bearing**, clockwise from north, to match the Inspector, not CAD's angle from east.
And the corner notch the brief suspected is real: filed as
a todo for `packages/geometry` (brief 01 since 2026-11-03).
603 → 642 tests.

## 2026-10-27: build | Brief 78 done, doors, windows, rooms and floors

Brief 78: four more tools. Doors and windows follow the pointer
along a wall, snap to its centre or to 0.05 m, take a typed distance from the nearer end, and turn red when
the linter's own three opening rules would refuse them. A click inside walls names a room on their inner
faces; a click inside a building lays a slab to their outer faces. Each part is one undo step.

**Rooms come from a planar graph of the centrelines**, every wall split where another meets it, because a
partition ending mid-wall shares no end with that wall and would otherwise close nothing. On 77's 8 × 6 m
box the room came out 7.76 × 5.76 m, 44.7 m² on the plan, and the slab 8.24 × 6.24 m.

**Outside the brief's file list:** `findEntity` and the Inspector now resolve openings and rooms, because
"type its offset in the Inspector" needs a selected opening to show up there. 642 → 665 tests.

## 2026-10-27: build | Brief 79 done, a new house, and scenes from the API

Brief 79: the picker lists the API's scenes when it
answers, falling back to the bundled three, and every open goes through one `openScene`. Save sends the
version it opened, so a file edited by hand meanwhile is refused with a dialog and a Reload, not
overwritten. New house posts an empty level on the open scene's site and opens it with the Wall tool.
Picking a drawing tool in a scene with a builder warns once, with Save as a new house as the way out.

**The API now returns `x-scene-mtime` on PUT and POST.** Without it the version from the read went stale on
the first save, and the second was refused. `hasBuilder` is worked out per listing from `src/<id>.ts` and
never stored; a test holds each builder's file name to its document id.

**`npm run scenes` was run from a copy in /tmp**, with the real builders linked in and a drawn scene beside
their outputs: it rewrote the three and left the drawn one byte-identical, and nothing was written into the
repo's `scenes/`. 665 → 691 tests, and `corpus/briefs/todo/` is empty again.

## [2026-10-31] maintenance | README: drawing in the plan view, and a GIF of it

A README refresh pass with the readme-docs standard. The README still said 72 tasks were done, the latest on 2026-10-07, and that the browser "only tweaks, lights and looks" with no CAD drawing, though briefs 73-79 (to 2026-10-27) made the plan view a surface to draw walls, doors, windows, rooms and floors in, with undo, redo and New house. It now says so, and a new `docs/images/draw-house.gif` shows New house, four typed walls, a door, two windows, a room and Save; `shots.md` has the beats. The three older images still match their screens and stay; `plan.webp` is now captioned as the plan sheet, which the plan view shows behind its Sheet toggle. Checked: `npm install`, `npm run build`, `npm run dev` and `npm run api` against a scratch copy of `scenes/`, so nothing was written into the repo.

## [2026-11-02] maintenance | Briefs reset

Part of an estate-wide reset. The seventy-nine briefs in `briefs/done/` are folded into the wiki
and deleted; brief numbering restarts at 01. The last commit that held them is `f8f39a0`: read
one with `git show f8f39a0:corpus/briefs/done/77-the-wall-tool.md`. Brief numbers in the entries
above refer to that set.

The log already told each brief's story; the outcomes of the drawing work (2026-10-27) held more
than the wiki did, so they now have [drawing.md](wiki/drawing.md): the plan view and its shared
linework, undo grouping, the Wall tool's exact corners and snap order, the linter as the opening
fit check, faces from split walls, and scenes read from the API. status.md drops its 79-row
table and keeps its account of the audits without numbers. The three finished todos in
`todos/done/` are deleted too (the dropped proxy-shapes one keeps its repro steps in the same
commit). Code comments, test titles and the READMEs no longer cite brief numbers.

## [2026-11-03] decision | Wall ends are mitred; brief 01

In an estate-wide grill with the owner: where walls meet, each wall's end is cut along the corner's
bisector in the mesh, the collider and the plan drawing, instead of extending it by half the other
wall's thickness, which is right only at 90°. Recorded in
[decisions-geometry.md](wiki/decisions-geometry.md), a new page split from
[decisions.md](wiki/decisions.md) with the geometry cache's entry, which passed 200 lines. The todo
`walls-leave-a-notch-at-every-outside-corner` is now
[brief 01](briefs/todo/01-wall-ends-are-mitred.md) and is deleted.

## [2026-11-03] done | Brief 01 — Wall ends are mitred where walls meet

[Brief 01](briefs/done/01-wall-ends-are-mitred.md). A remote session built the schema, mesh, cache
and collider halves and was killed before committing; this session checked that work, fixed it and
finished the drawing half. Where walls share an end, each end is cut where the faces cross, in the
mesh, the collider and the plan, from one outline in `derive/walls.ts`
([drawing.md](wiki/drawing.md#where-walls-meet)). **At three or more walls** each face meets the
nearest wall on its own side and the end bends through the centreline point. Dragging a corner
rebuilds exactly the walls whose ends change: three, for W-01 and W-04's corner.

**Found on the way, fixed:**
- A fresh `PhysicsWorld` answered every overlap and ray query "nothing": Rapier builds its broad
  phase on a step. The overlap tests passed only because the drop tests had stepped the world
  first. It now steps once when built.
- A stretch beside an opening inside a sharp corner's mitre came out a bow tie in the collider and
  the plan; `wallOutline` now clips the whole outline instead.
- Looking at the regenerated sheets showed the poché stroke's 45° miter join as a spike outside
  every corner; the stroke now has a miter limit of 2.

**Outside the brief's file list:** `physics/src/world.ts` (the step), and the web app's
`LevelDrawing.tsx` and `plan-view.ts`, so the plan view and Fit read the mitred ends too. The Wall
tool's ghost stays square: it meets nothing until it is committed.

**The four plan snapshots were regenerated once.** Only wall poché paths changed; the sheet sizes,
dimensions, openings and labels are byte for byte the same. Sampled around every changed corner:
no overlap and no gap, and the filled area is exactly the notches (Elmsgate's first floor,
4 × 1.7² = 11.56 mm² at 1:100). Greenhollow's plan view in the browser shows its corners closed;
the 3D viewport could not be captured headless (the screenshot times out on the WebGL canvas), so
the mesh rests on its tests. No render series or timing runs. 691 → 712 tests.

## [2026-11-04] decision | Schema migrations are no longer an open question

In an estate-wide grill the owner dropped the parked migrations question. open-questions.md has
nothing open and status.md no longer lists it; decisions-scene.md still says what counts as a
schema bump.

## [2026-11-06] brief | SolidCraft and CADCraft against Solstice; brief 02

The owner asked for one brief comparing SolidCraft, CADCraft and Solstice. The research was done
on the day from each project's own repository and docs, pinned at SolidCraft `28dcbbc` and CADCraft
`fc157ea`, and it lives in [brief 02](briefs/todo/02-solidcraft-and-cadcraft-against-solstice.md).
That follows brief 74's shape. SolidCraft is B-rep solid CAD for mechanical parts, and its
browser app is 101 MB of WASM. CADCraft is still 2D drafting with 3D at 2%, and it has doubled its
commits since brief 74. The CADCraft link given with the request (a Codeberg repository) does not
exist; the project is `storytold/cadcraft`. Neither has code worth taking. The idea worth taking is
their command registry served to a headless CLI and MCP. The brief proposes a small `lint` and
`plan` CLI first, with MCP, plan DXF export and glTF export left as owner decisions. Nothing was
built.

## [2026-11-06] decision | SolidCraft and CADCraft answered; brief 03, a CLI

The owner answered brief 02's five decisions with its recommendations:
references only, no constraint solver, no DXF or glTF export for now, and
the CLI first for agents. Brief 02 moved to `done/`; brief 03 (a CLI that
lints a scene file and draws its plan) is filed as 3D-sandbox-03. Recorded
in [decisions.md](wiki/decisions.md), "Agents get a CLI; no constraint
solver".

## [2026-11-06] decision | Brief 03: a shared package and a minimal CLI

The owner took both of brief 03's calls with one change of shape: the work
lives in a new package (reading, linting with the build's options, drawing
a plan), which `scenes/build.ts` and a later MCP server can use too, and
`apps/cli` stays a thin wrapper over it.

## [2026-11-06] build | Brief 03: a CLI lints a scene file and draws its plan

`npm run solstice -- lint <file>` and `plan <file>` work on any scene file,
including a drawn one with no builder, which nothing outside the browser and
the API checked before. The shared work is a new package,
`@solstice/scene-tools`: `lintSceneFile`, `planSceneFile` and
`sceneLintOptions`, the asset lists that moved out of `scenes/build.ts`.
The build now imports them, and its output and the three scene files are
unchanged. `apps/cli` parses arguments with `parseArgs`, calls the package
and prints; no new dependency. The loop for an agent, the exit codes and the
npm traps are in [scene-tools.md](wiki/scene-tools.md).

**Decided while building.** The package ships TypeScript source run by
Node's type-stripping, as `scenes/build.ts` is, rather than a `dist/`: it
reads `assets/manifest.ts` and `assets/verified.json` where they are, and a
compiled package cannot import outside its `src/`. A new
`npm run typecheck:tools` covers it and the CLI, and `npm run check` runs
it. Usage mistakes exit 2, with unreadable files, so exit 1 always means
"fix the scene". `plan --level` with an id the scene lacks is refused;
`planSvg` would have drawn the first level.

24 tests added, in `packages/scene-tools/test/` and `apps/cli/test/`. Run:
lint, `typecheck`, `typecheck:scenes`, `typecheck:tools`, `npm run scenes`,
the new tests and two neighbours, the corpus lint, and the acceptance by
hand. Not run: the full `npm test` and `build:web`, to spare the shared
machine; the change touches neither the web app nor the existing packages.

## [2026-11-10] brief | 04 Base UI 1.9.0 built

`@base-ui/react` 1.8.0 to 1.9.0, pinned exactly in `apps/web/package.json` (f9a65a7). Lockfile moved only Base UI's
own tree. Typecheck, 261 web tests and the web build pass; no source change. The 1.8.0 entry above stays as history.

## [2026-11-11] build | 05 The house style and the quality harness

Prettier 3.9.10 at width 120 replaces Biome 2.5.13; ESLint 10.9.1 with the vendored house config, TypeScript 6.0.3,
knip and dependency-cruiser in `check:conventions`, `check:fast`, a root `CLAUDE.md` and `.claude/rules/`. The
reformat is its own commit (80 files, whitespace and wrapping only; the bundle compare of every file shows no
difference) and is in `.git-blame-ignore-revs`. 97 source `!` removed, one file per commit, scenes byte-identical
after each. Details in the brief's outcome note.

## [2026-11-11] build | 07 The server in the house code structure

`apps/api` follows the estate's code-structure skill: `server.ts` listens, `app.ts` builds, `config.ts` parses the
environment with zod and names each bad variable, `plugins/` holds CORS and the error handlers, `features/scenes/`
and `features/health/` hold the seven routes, `lib/api-error.ts` holds the one `ApiError`. Every route declares its
schemas through `@fastify/type-provider-zod` 1.0.3, and `check-structure` runs strict. The decisions, and what waits
for the day the API is exposed, are in [decisions-api.md](wiki/decisions-api.md).

**Before and after.** A capture of 40 replies over a copy of the three scenes, taken before the first commit: steps 1
and 3 changed none of them. Step 2 changed five on purpose: an empty or malformed JSON body (POST and PUT) went from
500 `{"error":"internal"}` to 400 `bad_request`, a 1.1 MB body to 413 `too_large`, and an unknown route from
Fastify's `{ message, error, statusCode }` to `{ error: "not_found", message }`. A 500 now carries a fixed `message`
and is logged (pino at `warn` in `server.ts`; under `logger: false` it was not). The capture grew to 45 replies before
the route schemas, and each schema left all 45 byte-identical but one: a `PUT` with no body reads "received null" in
its 422 finding instead of "received undefined". No field was dropped, so there is no leak to note. The scene bodies
through `SceneDocument` are byte-identical (greenhollow 17,306 bytes, elmsgate 8,108, villa-carpathia 4,640), and
`apps/api/test/replies.test.ts` keeps that compare. API tests: 42 before, 72 after. `npm run check` exits 0.

## [2026-11-11] build | 06 Base UI by the conventions, and a theme switch

Every control now sits on Base UI 1.9.0 under `apps/web/src/components/ui/`: a `Dialog` for the three scene dialogs, a
`Select` with `items` for the six pickers, `Checkbox`, `Slider`, a `ToggleToolbar` for the plan tools, a `PointPopover`
for the room and typed-distance popovers, and a Light, Dark and System switch (a `RadioGroup`, dark on a first visit).
`check-base-ui` is strict at 0. The calls are in [decisions-web.md](wiki/decisions-web.md). The house-style 1.2.0 sync
went first (`1a287b9`): nothing retired, no directives to delete.

## [2026-11-25] todo | Brief 08: the colour mode is kept under Solstice's own key

Filed from the owner's report that the colour-mode picker acts across apps. Solstice and six other apps on the shared
domain keep the choice under the bare `theme` key; it moves to `solstice.theme`, carrying the old value over once.
Ships with `node cli.ts solstice deploy`.

## [2026-11-26] build | 08 The colour mode is kept under Solstice's own key

The Light, Dark and System choice moved from the bare `theme` key to `solstice.theme`, so Solstice no longer shares it
with the other apps on the domain. The boot script in `index.html` and `readThemeChoice` in the store both carry a valid
bare `theme` over once when `solstice.theme` holds nothing valid; the bare key is never written or deleted
(`LEGACY_THEME_KEY` names it). First visit stays dark, so an unknown value in either key reads as dark, not light (the
Darkroom decision in [decisions-web.md](wiki/decisions-web.md)). The repo has no e2e specs, so none needed the new key.
Checked in Chromium on the dev server: a bare `light` carried over with no dark flash, picking Dark wrote only
`solstice.theme`, and setting the bare key to `light` then reloading left the page dark. `npm run check` exits 0. Its first run on the fresh clone reported 17 `no-unnecessary-type-assertion` lint errors; they were
the typed rules running before the packages' `dist/` existed, and a second run (after `tsc --build` made it) had none, with
or without this change. brief-board was not updated: it was not available in this session.

## [2026-11-29] brief | 09 WASD moves the camera; 10 a View menu

Filed from the owner's ask of 2026-11-29: WASD (with Q/E and Shift) flies the camera and its orbit target; a View dropdown switches the viewport between Current, No roofs and Blueprint, a view setting kept under Solstice's own key.

## [2026-11-30] build | 09 WASD moves the camera

W, A, S, D fly the viewport camera, E and Q rise and sink, Shift is three times faster. The camera and the orbit target
move together, at 0.6 of the distance to the target per second times the frame's delta time (capped at 0.1 s). Keys are
ignored in text fields, with Ctrl, Alt or Meta held and while the plan is open; blur, a hidden tab or opening the plan
drops held keys. The move is `engine/cameraKeys.ts`, applied in `SandboxEngine`'s frame loop and fed by `Viewport`.
Nothing is saved. Checked in Chromium with SwiftShader (screenshot comparison, since the camera is not exposed);
`npm run check` exits 0. brief-board was not updated: it was not reachable from this session. Folded into
[decisions-web.md](wiki/decisions-web.md). Ships with `node cli.ts solstice deploy`.

## [2026-11-30] build | 10 A View menu: Current, No roofs, Blueprint

A View `Select` in the toolbar draws the viewport as it is, without its roofs, or as a blueprint: a `#153b6b` ground,
flat fills a step lighter, white edges at 30° creases with the plan's line weights, no lights or sky. The mode is kept
under `solstice.viewMode`, never in the scene document, and renders build their scene in the saved look.
`engine/viewMode.ts` records what it changes and disposes what it makes: after 50 switches in the dev app,
`renderer.info.memory` (62 geometries, 4 textures) was back where it started. A click now skips hidden objects, so No
roofs lets you pick the rooms. `npm run check` exits 0; `scenes/` unchanged. The toolbar is now wider than 1280 px
(status.md, Open). brief-board was not updated: it was not reachable from this session. Folded into
[decisions-web.md](wiki/decisions-web.md). Ships with `node cli.ts solstice deploy`.

## [2026-12-01] brief | Task 11: Find the AI tells in Solstice's UI text

Filed from the owner's ask of 2026-12-01 to unslop the UIs, one research brief per project with an interface. It reads the UI text against the unslop skill's patterns, presents the findings in `wiki/ui-text.md`, and puts the proposed changes in a todo for the owner's go. No code changes. See [briefs/done/11-find-the-ai-tells-in-the-ui-text.md](briefs/done/11-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] brief | Task 11 widened to the look

The owner asked for the look as well as the words. The brief now also runs impeccable's detector over the UI source and reads the main screens against its product slop test; a change to an approved look is an Owner call. Its output moves to `wiki/ai-tells.md` and `todos/unslop-the-ui.md`. See [briefs/done/11-find-the-ai-tells-in-the-ui-text.md](briefs/done/11-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-01] done | Task 11: AI tells in Solstice's UI text and look

Researched, nothing changed outside `corpus/`. [wiki/ai-tells.md](./wiki/ai-tells.md) holds the summary, what was
searched, the before and after rows, six owner calls and what the pass would touch; [todos/unslop-the-ui.md](./todos/unslop-the-ui.md)
holds the 17 words rows and 3 look rows that wait for the owner's go. The words are nearly clean (no AI vocabulary,
exclamation mark, emoji or curly quote); the cluster is the em dash in status and error messages. The detector found 0
hits on 56 files. Brief: [11](./briefs/done/11-find-the-ai-tells-in-the-ui-text.md).

## [2026-12-02] brief | Tasks 12-23 from the owner's asks of 2026-12-02

Twelve briefs from one message: the floor glitch, first-person controls with Space and Ctrl, G for gravity, a keys
manual, the wall in the entrance and the room spacing, a Romanian wooden porch, and furnished interiors. Found while
checking them: the floor glitch is the ground slabs' tops lying in the terrain's plane at y = 0 in all three scenes
(12, the terrain is cut under them); the wall in the entrance is `P-hall-e` on the front door's centre line, and most
partitions stop 15 cm short of the outer walls (16, a new plan of living room, two bedrooms, kitchen, bathroom and a
small hall, linted before filing); the live site loads no models or textures, because only the dev server serves
`assets-src/` (17); the schema cannot draw sturdy posts or a lean-to roof (18) or a room's floor, and no CC0-site-wide
library has kitchen or bathroom fixtures (20, fixtures drawn from the document; 23, their editor side). Order: 12, 13,
14, 15 (controls), 16 (plan), 17 (assets live), 18 and 19 (porch), 20, 21, 22 and 23 (interiors). Nothing built. See
[briefs/todo/](briefs/todo/).

## [2026-12-02] incident | 12 The floor stops flickering against the grass

Symptom: the owner saw strips of grass on the floor that changed with the camera angle. Root cause: every ground-floor
slab's top lies at `level.elevation`, 0 in all three scenes, which is the terrain's plane, so the floor and the grass
fought in the depth test (and a ray in the path tracer could pick either face). Fix: 4bd8810 cuts the terrain under
every slab whose span contains y = 0. `context/terrain.ts` builds a `ShapeGeometry` of the site with the slabs merged,
clipped to the site and taken out as holes; a slab above the ground keeps the grass under it. The loop:
`packages/geometry/test/terrain.test.ts` casts rays down through every ground slab of the three scenes and fails if one
meets the terrain at the slab's top. It failed on all three before the fix (4260, 1475 and 925 probes) and passes after.
It also checks the terrain's area against `polygonNetArea` of the site less the cut slabs. Shots in
[verify/2026-12-02-floor](verify/2026-12-02-floor/): the pond and the house floor before and after. The call is in
[decisions-geometry.md](wiki/decisions-geometry.md). Ships with `node cli.ts solstice deploy`. Brief:
[12](briefs/done/12-the-floor-stops-flickering-against-the-grass.md).

## [2026-12-02] build | 13 The camera is a first-person free flyer

The orbit is gone. The viewport camera keeps a position, a yaw and a pitch clamped to ±89°, and starts where the orbit
started. Left-drag turns the view in place (0.25° a pixel, the scene following the pointer), right-drag pans along the
camera's right and up, the wheel moves 0.5 m a notch along the view (three times with Shift), one finger turns and two
pinch and pan. A press selects on release and only under 4 px of travel, so a drag only looks; a press the gizmo takes
neither looks nor selects. W, A, S and D move on the ground plane, Space goes up and either Ctrl down beside E and Q,
at 4 m/s (12 with Shift), and the eye stays 0.2 m above the ground. While Ctrl flies down a `beforeunload` listener
makes Ctrl+W ask before leaving; Space is left to a focused button or other control, and a press on the canvas blurs
it. Framing a shot turns the camera to the shot's target. Code: `engine/cameraKeys.ts`, `engine/look.ts`,
`engine/firstPersonControls.ts`, `ui/cameraKeyRules.ts`, `SandboxEngine`. Folded into
[decisions-web.md](wiki/decisions-web.md), "The first-person camera". Shots in
[verify/2026-12-02-camera](verify/2026-12-02-camera/). Ships with `node cli.ts solstice deploy`. Brief:
[13](briefs/done/13-the-camera-is-a-first-person-free-flyer.md).

## [2026-12-02] build | 14 G switches gravity on, and you walk

G toggles Fly and Walk. In Walk a capsule 1.75 m tall stands on what is below the camera, with the eye at 1.62 m:
W, A, S and D walk at 2 m/s (4 with Shift), Space jumps, Ctrl crouches to a 1.0 m eye and stands again only where
there is room, steps up to 0.3 m are climbed, gravity is 9.81 m/s² capped at 20 m/s. Doors pass, walls stop it. Inside
something, above nothing or without room, G stays in Fly and the status line says why. The lens label ends in Fly or
Walk; edits rebuild the walker where it stood; framing a shot or loading another scene goes back to Fly. Rapier's
character controller sank into Greenhollow's 280 m terrain box when resting on it, so the capsule floats 0.3 m above
the feet and a ray finds the ground. Also, from the controller's ruling on 13: picking a shot hands the keys back to
the view. Code: `packages/physics` (`Walker`, `standingSpotBelow`), `engine/walking.ts`, `engine/cameraKeys.ts`,
`ui/cameraKeyRules.ts`, `SandboxEngine`, the `Select` wrapper. Folded into [decisions-interiors.md](wiki/decisions-interiors.md), since decisions-web.md is at the page limit,
"Walk". Shots in [verify/2026-12-02-walk](verify/2026-12-02-walk/). Ships with `node cli.ts solstice deploy`. Brief:
[14](briefs/done/14-g-switches-gravity-on-and-you-walk.md).

## 2026-12-02: A keys manual opens with the question mark

`?` or the new "Keys" button in the corner of the 3D view and the plan opens a dialog with one table per area (3D view,
Walk mode, Plan view, Scene tree, Everywhere), key in a `<kbd>` and a few words each. Rows are in `ui/keys.ts`, the open
state is `dialog: { kind: "keys" }`. Folded into [decisions-interiors.md](wiki/decisions-interiors.md), since decisions-web.md is at the page limit, "The keys manual". Shots in
[verify/2026-12-02-keys](verify/2026-12-02-keys/). Todo filed: letter keys on a focused select also fly the camera
(`startsFly` lacks `takesLetters`). Ships with `node cli.ts solstice deploy`. Brief:
[15](briefs/done/15-a-keys-manual-opens-with-the-question-mark.md).

## 2026-12-02: Greenhollow gets a clear entrance and five good rooms

The wall in the entrance (`P-hall-e` on the front door's centre line) is gone. Greenhollow now has six rooms: a small
L-shaped hall (10.1 m²) behind the front door, the bathroom (5.8 m²) and two bedrooms (13.4, 13.5 m²) along the street
front, and a living room (53.9 m², hearth on `P-chimney`) and a kitchen-diner (23.9 m²) on the garden side. Partitions
are `P-band`, `P-east`, `P-bath-w`, `P-bath-e`, `P-bath-n` and `P-chimney`; they meet the outer walls at their inside
faces. `w-f2` is the bathroom window and `w-e2` the kitchen window. The larder and third bedroom are gone. `planSvg`
puts a room's label at its pole of inaccessibility when the bounding-box centre lies outside the room (the L-shaped
hall); the other two sheets are byte-identical. The web editor's plan view labels rooms by its own rule and still puts
"HALL" over the bathroom: a follow-up in `apps/web`. Shots and the before and after plan sheets in
[verify/2026-12-02-plan](verify/2026-12-02-plan/). Ships with `node cli.ts solstice deploy`. Brief:
[16](briefs/done/16-greenhollow-gets-a-clear-entrance-and-five-good-rooms.md).

## 2026-12-02: The live site loads the models and textures, and each scene loads only its own

The web build writes `dist/assets-src/` from the manifest and the bundled scenes. It holds each placement's glTF as it
is, the tree impostor, and the materials' colour, normal, ARM, roughness and AO maps at 1k, with an `index.json` from the
same `assetIndex` the dev server uses (`assets/index-json.ts`, `assets/ship.ts`, `shipAssetsSrc` in
`apps/web/vite.config.ts`). The 1k copies are made by `sharp` 0.35.6, a pinned dev dependency of `@solstice/web`, under
the controller's ruling, and cached in `node_modules/.cache/solstice-1k`. The build printed 41.8 MB (models 30.9,
impostors 3.8, maps 7.1 at 1k from 65.5 at 2k; the 2k files would have made 100.2 MB), with
`ambientcg/PavingStones137` not downloaded and named in its warning. `AssetLoader` reads under the app's base and loads
only the assets the open scene names. On Greenhollow: 98 asset requests and 272.6 MB before (dev), 46 and 27.6 MB on
the `/solstice/` preview, none at the root; `renderer.info.memory.textures` 17 before and after. Todo filed: placements
draw in the terrain material, and their glTF textures (about 29 MB) ship unused. Folded into
[assets.md](wiki/assets.md), "Assets on the live site", with a short section of the same name in
[decisions-web.md](wiki/decisions-web.md), which had no room for more under the corpus lint's 200 lines. Shots in
[verify/2026-12-02-assets](verify/2026-12-02-assets/). Ships with `node cli.ts solstice deploy` after `npm install` and
`bash assets-src/download.sh`. Brief: [17](briefs/done/17-the-live-site-loads-the-models-and-textures.md).

## 2026-12-02: Placed models keep their own materials, and their textures ship at 1k

`prepareAsset` returns one part per glTF material (`parts: { geometry, material }[]`), and each placement is a group
named `placement:<id>` holding one mesh per part, `placement:<id>:<n>`, in the part's own GLTFLoader material. Two
placements of one model share its materials; a scene's `dispose()` leaves them, and the asset's geometry, to the loader.
The armchairs, coffee table and garden set no longer wear the lawn. `prepareAsset` turns `vertexColors` off, because the
parts carry no colours and the coffee table's `COLOR_0` is black. The web build resizes the JPEG and PNG images a
shipped `.gltf` names to 1k under their own names, with the maps' `sharp` cache: it now ships 18.1 MB, from 41.8 MB
(the 21 glTF textures went from 29.3 MB to 5.6 MB). `renderer.info.memory.textures` on Greenhollow went from 24 to 39.
The path tracer takes the materials through its scene generator (a unit test); a render was not seen, since software GL
never finishes one. Folded into [assets.md](wiki/assets.md), "Assets on the live site". Shots in
[verify/2026-12-02-model-materials](verify/2026-12-02-model-materials/). Ships with `node cli.ts solstice deploy` from a
checkout with `assets-src/` downloaded. Brief: [24](briefs/done/24-placed-models-keep-their-own-materials.md).

## 2026-12-02: The schema draws a veranda and a lean-to roof

`Run` gains the kind `veranda` and `Roof` the kind `shed`, with an optional `fall`, the bearing a shed slopes down
toward (0 is -Z, 90 is +X). Both are additive, so `schemaVersion` stays at 1 and the three scenes parse, lint and
serialise as before. A veranda is one row of `width`-square posts at `spacing` bays, one post on each corner, a beam
the post's width wide and 0.16 m deep up to `height`, and a 45° knee brace on each side of each post along the run,
from 0.55 m below the beam, inward only at the ends. A shed is a 0.25 m slab whose underside is `baseElevation` at the
low eave and rises by span times tan(`pitch`) to the edge opposite `fall`; `roofRise` returns that rise. Lint: a
veranda post outside 0.08 to 0.5 m and a shed without a `fall` that is a multiple of 90 are errors, a `fall` on another
kind is a warning, and a shed finds its level by its high edge. The scene tree draws a veranda as `⊤`. Folded into
[decisions-scene.md](wiki/decisions-scene.md) and [glossary.md](wiki/glossary.md); the impostor atlas decision moved to
[decisions-geometry.md](wiki/decisions-geometry.md) to keep decisions-scene.md under 200 lines. Shots of a throwaway
document in [verify/2026-12-02-veranda](verify/2026-12-02-veranda/). Ships with `node cli.ts solstice deploy`; nothing
visible changes until task 19. Brief: [18](briefs/done/18-the-schema-draws-a-veranda-and-a-lean-to-roof.md).

## 2026-12-03: Greenhollow's porch becomes a wooden prispă

The porch along the house's west wall is the plain boarded prispă of the Banat: walls of plank boarding 0.9 m high on
its three open sides (`porch-w`, `porch-n` with a gap to the garden path, `porch-s` with a gap to the front lawn),
ending at the house wall's outside face; a `veranda` of five 0.16 m dark oak posts with a beam and knee braces; a `shed`
roof in the house's clay tile falling west at 9° from 2.10 m; a plank deck in place of the brick paving; and the painted
bench against the house, facing west. New materials `wood-oak-dark` (ambientCG `Wood049`), `porch-boards` and
`porch-deck` (Poly Haven `brown_planks_09`); `roof-zinc` and the colonnade went. The beam meets the roof's underside
within 14.2 mm at every post (`packages/geometry/test/greenhollow-porch.test.ts`), and the walker goes in by one gap,
out by the other and stops at the boards (`packages/physics/test/world.test.ts`). The plan sheet is unchanged: it draws
the house envelope only. Open: the boards render horizontal where the owner asked for vertical ones, since the
texture's planks run across the image and the schema has no texture rotation (asked on the board). Folded into
[assets.md](wiki/assets.md) and [status.md](wiki/status.md). Shots in [verify/2026-12-02-porch](verify/2026-12-02-porch/).
Ships with `bash assets-src/download.sh` in the deploying checkout, then `node cli.ts solstice deploy`. Brief:
[19](briefs/done/19-greenhollow-s-porch-becomes-a-wooden-prispa.md).

## 2026-12-03: A material turns its texture a quarter turn, and the porch boards stand upright

`Material` gains an optional `textureRotation`, 0, 90, 180 or 270 degrees (any other value fails validation with
"texture rotation: 0, 90, 180 or 270 degrees"); it is additive, so `schemaVersion` stays at 1 and a material without it
serialises as before. `boxProjectUv` takes a count of quarter turns, which `generateScene` passes as
`textureRotation / 90` beside `textureScale`: one turn maps a face's projected (u, v) to (v, -u), so at 90 the image's
width runs up a wall, or along z on a floor. With no turn the UVs are today's exactly. The raster view and the path
tracer read the same `uv` attribute, and the tracer computes its tangents from it, so both draw the turn (read in the
code; a path-traced render does not finish on software GL). Greenhollow's `porch-boards` and `porch-deck` take 90: the
prispă's planks stand upright, the plain vertical boards the owner picked, and the deck's run north to south along the
porch; the scene file gained those two lines only. Folded into [decisions-geometry.md](wiki/decisions-geometry.md),
[assets.md](wiki/assets.md) and [status.md](wiki/status.md). Shots in
[verify/2026-12-03-porch-boards](verify/2026-12-03-porch-boards/). Ships with brief 19 in the next
`node cli.ts solstice deploy`, after `bash assets-src/download.sh`. Brief:
[25](briefs/done/25-a-material-turns-its-texture-a-quarter-turn.md).

## 2026-12-03: Rooms take a floor finish, and kitchens and bathrooms get fitted fixtures

A room may name a `floor` material: the generator draws its polygon as one upward face 0.01 m above the level,
`floor:<room id>`, so it never sits coplanar with the slab, and its UVs go through `boxProjectUv`, so the material's
`textureRotation` turns its planks. The subject may hold `fixtures`, drawn from the document because no CC0 library
has fitted kitchens, wardrobes or sanitary ware: ten kinds (base-units, wall-units, tall-unit, wardrobe, bed, bath,
shower, wc, basin, rug), each sized by kind unless it says otherwise, built from boxes, bevels and lathes under 1,000
triangles, as a group `fixture:<id>` with a finish mesh where the kind has a second material. Every fixture but a rug
stops a walker; lint warns about a fixture outside every room, one overlapping a wall and a finish a kind never draws;
a size outside 0.01 to 6 m fails validation. Both fields are optional, so the three scene files and the plan
snapshots are unchanged. The first shots showed shadow acne on 18 mm fronts, so fronts are blocks reaching into the
carcass and the thin rug and glass cast no shadow. Folded into a new
[decisions-interiors.md](wiki/decisions-interiors.md), split from a full decisions-scene.md,
[glossary.md](wiki/glossary.md) and [status.md](wiki/status.md). Shots in
[verify/2026-12-02-fixtures](verify/2026-12-02-fixtures/). Ships with the next `node cli.ts solstice deploy`; nothing
visible changes until task 21 furnishes Greenhollow. Brief:
[20](briefs/done/20-rooms-take-a-floor-finish-and-fitted-fixtures.md).

## 2026-12-03: The living room, the hall and the kitchen are furnished

Greenhollow's day side is a Romanian country house lived in today. Oak planks (`oak-planks`, Poly Haven
`oak_wood_planks`, turned 90 so the boards run north to south) in the living room and the hall, terracotta tiles
(`brown_floor_tiles`) in the kitchen. In the living room a round masonry heater stands in front of the chimney breast;
the painted bench sofa faces it across a brick-red wool rug (ambientCG `Fabric085`: `floral_jacquard` read as a flat
charcoal sheet, and a mapped material cannot be tinted) with the long low table on it and a rocking chair at the side;
the gingham farmhouse table and six painted chairs stand by the garden window, two steps from the kitchen door; the
painted dresser stands between the hearth and the hall door, with three carved plates on its counter, because a
placement turns about y only and cannot hang them. The hall has the shoe bench and a runner; the kitchen one sage run
along the east wall (fridge, base units under the window, the cooker in a gap, more base units, wall units, an oak
worktop) and a breakfast table for two under the end window. Ten new models, 60,422 triangles as placed; three new
textured materials. A scratch script measured the rules on the built scene: every route between doors at least
1.20 m wide, no door swing touched, nothing taller than a sill within 0.6 m of a window. `renderer.info`: 62 to 91
geometries, 49 to 83 textures, 87,986 to 167,322 triangles at the Overview shot; the web build ships 33.2 MB. Three
tests that pinned Greenhollow's old contents were updated. Folded into [assets.md](wiki/assets.md),
[decisions-interiors.md](wiki/decisions-interiors.md) and [status.md](wiki/status.md). Shots in
[verify/2026-12-02-day-rooms](verify/2026-12-02-day-rooms/). Ships with the next `node cli.ts solstice deploy`, after
`bash assets-src/download.sh`. Brief: [21](briefs/done/21-the-living-room-hall-and-kitchen-are-furnished.md).

## 2026-12-03: A placement can tilt, and the carved plates hang on the wall

Placements gain `rotationX`, in degrees from -90 to 90, optional: the model tilts about its own x axis through its
bottom centre, then turns by `rotationY` (Euler `YXZ`), so a tilt of 90 stands a model built flat face-out toward its
facing. The mesh takes the tilt between its scale and its turn, only when it is not 0, so untilted placements build
exactly as before, and picking, the selection box, the gizmo and the path tracer follow the baked meshes unchanged. A
placement's collider stays a box turned about y, sized and centred on the tilted bounds (`placementBox`), so a hung
plate is a thin slab on the wall. The Inspector shows Tilt under Rotation, and Drop to floor uses the same box.
Greenhollow's three `carved_wooden_plate` leave the dresser's counter and hang upright at 1.6 m, 0.02 m off the wall,
0.31 m apart, on the stretch between the chimney breast and the dresser: not over the dresser, which stands 2.57 m tall
with a full back panel, so a row at 1.6 m within its width would hide behind it. Their small y turns are gone, since
any past about 8 degrees cuts into the wall; the owner is asked on the board where the plates should hang. A scratch
frame at tilt -90 shows the plain back where 90 shows the carved face. `greenhollow.scene.json` changed only in the
three plates. Folded into [decisions-interiors.md](wiki/decisions-interiors.md) and [status.md](wiki/status.md). Shots
in [verify/2026-12-03-plates](verify/2026-12-03-plates/). Ships with the next `node cli.ts solstice deploy`. Brief:
[26](briefs/done/26-a-placement-can-tilt.md).

## 2026-12-03: The bedrooms and the bathroom are furnished

Greenhollow's night side, quieter than the day rooms. Oak planks in both bedrooms, 15 cm ceramic tiles
(`floor_tiles_08`) in the bathroom. Bedroom 1: the bed with its headboard on the chimney breast, an oak base and a
white linen duvet, shifted 0.08 m west so the door's swing clears it; a painted nightstand at its head on the window
side, a cream wool rug (ambientCG `Carpet016`) beside it, a 0.9 m white-grey wardrobe at the street corner of the east
wall, and three carved plates hung over the headboard. Bedroom 2: the carved day bed along the north wall with two
plates over it at 1.6 m, the small table as a desk under the east window (scaled 1.43 to a 0.76 m top, since the
painted chair's seat is at 0.59 m) with its chair, the painted dresser as the bookcase, a 1.2 m wardrobe and a rug.
Bathroom: a bath, a WC and a basin on an oak cabinet, in a white ceramic. Three new models (6,595 triangles), two new
textured materials. One nightstand, not two: the door's swing covers the head of the bed's east side. The first
wardrobe is 0.9 m, not 1.8: a longer one closes the way round the bed's foot. `hanging_picture_frame_02` was placed
and taken out again: its blended glass has no alpha and draws as a black panel; the owner is asked on the board what
the free model slot should take. No laundry basket, since all four named models resolved. A scratch script measured
the rules on the built scene: no door swing touched, both beds 0.6 m clear on their open sides, every way from a door
at least 0.92 m except the 0.80 m bedside strip and the bathroom's 0.8 m door. `renderer.info`: 91 to 114 geometries,
83 to 99 textures, 167,322 to 210,410 triangles at the Overview shot; the web build ships 37.9 MB. Two todos filed:
the front roses' scatter grows a shrub inside Bedroom 1, and blended glass with no alpha draws opaque. Folded into
[assets.md](wiki/assets.md) and [status.md](wiki/status.md). Shots in
[verify/2026-12-02-night-rooms](verify/2026-12-02-night-rooms/). Ships with the next `node cli.ts solstice deploy`,
after `bash assets-src/download.sh`. Brief: [22](briefs/done/22-the-bedrooms-and-the-bathroom-are-furnished.md).

## 2026-12-04: Fixtures can be picked, moved and inspected

`findEntity` and `translateEntity` know fixtures, so a click on a worktop selects it and the gizmo drag moves it (one `Move <id>` undo step; Viewport and the engine are unchanged). The scene tree lists them under "Fixtures" and the Inspector shows id, kind, size, material and finish read-only. Checked in the dev app on Greenhollow at 1280x800 (light): a click on `k-base-window` selected it, a gizmo drag moved it and raised the two fixture warnings, one Ctrl+Z put it back. At 390x844 (dark) the app still has no phone width (the canvas is 0 px wide), so that shot shows the tree and Inspector only. Folded into [decisions-interiors.md](wiki/decisions-interiors.md), since decisions-web.md is at the page limit. Shots in [verify/2026-12-02-fixture-editor](verify/2026-12-02-fixture-editor/). Ships with the next `node cli.ts solstice deploy`. Brief: [23](briefs/done/23-fixtures-can-be-picked-moved-and-inspected.md).

## 2026-12-08: Letter keys on a focused select stop flying the camera

With a closed Select trigger focused, W, A, S, D, E and Q both moved the camera and ran the select's typeahead (E on
the scene picker picked Elmsgate and flew up). `startsFly` now leaves those six codes to a target that `takesLetters`,
which joins the key context `togglesWalk` already read; Space, Shift and Ctrl are unchanged. Two tests, one per
layer. brief-board was not updated: the `brief-board` command is not installed in this cloud session. Folded into
[status.md](wiki/status.md). Ships with the next `node cli.ts solstice deploy`. Brief:
[27](briefs/done/27-letter-keys-on-a-focused-select-do-not-fly.md).

## 2026-12-08: The plan view labels an L-shaped room inside it

The editor's plan view put each room label at its bounding-box centre, so Greenhollow's L-shaped hall wrote HALL over
the bathroom. `LevelDrawing.tsx` now uses `labelPoint`, which the printed sheet already used: the centre when it is
inside the room, else the pole of inaccessibility. One test with an L-shaped and a rectangular room. Folded into
[status.md](wiki/status.md). Shots in [verify/2026-12-08-plan-label](verify/2026-12-08-plan-label/). Ships with the
next `node cli.ts solstice deploy`. Brief: [28](briefs/done/28-the-plan-view-labels-an-l-shaped-room-inside-it.md).

## 2026-12-08: The front roses stay out of the house

Greenhollow's `roses-west` field ran 1.15 m past the front wall's outer face, and two of its nine shrubs landed in
Bedroom 1 and in the wall. Both rose fields now exclude the house's outer outline (`HOUSE_OUTSIDE`). The west field
draws 8 shrubs, all reshuffled, since the first point of its stream was one of the two inside; the east field never
reached the house and its shrubs are unchanged. Only the two `exclude` lists changed in the scene file. Folded into
[status.md](wiki/status.md). Shots in [verify/2026-12-08-roses](verify/2026-12-08-roses/). Ships with the next
`node cli.ts solstice deploy`. Brief: [29](briefs/done/29-the-front-roses-stay-out-of-the-house.md).

## 2026-12-08: Blended glass with no alpha draws as clear glazing

`hanging_picture_frame_02`'s glass is `alphaMode: BLEND` with a JPEG colour map and no alpha anywhere, so it drew as an
opaque black panel over the painting. `prepareAsset` now turns such a material (transparent, no depth write, opacity 1,
no alpha map, no transmission, a JPEG or no colour map) into glazing at 0.1 opacity, and its mesh casts no shadow. Of
the downloaded models it also catches `electric_stove`'s oven door, which now shows the oven inside. Ten tests in a new
`glazing.test.ts`. No scene changed; the frame is not placed back (the owner was asked on the board what the free
slot takes). Folded into [decisions-interiors.md](wiki/decisions-interiors.md) and [status.md](wiki/status.md). Shots
in [verify/2026-12-08-glazing](verify/2026-12-08-glazing/). Ships with the next `node cli.ts solstice deploy`. Brief:
[30](briefs/done/30-blended-glass-with-no-alpha-draws-as-clear-glazing.md).

## 2026-12-08: The plan sheet draws the porch

The 1:100 sheet drew only the house envelope and the walls inside its box, so Greenhollow's prispă was missing. A wall
group that reaches the envelope's outer faces now joins the sheet; a wall lower than the cut is drawn as seen (outline
only, broken at full-height gaps, no door symbol); a veranda's posts are drawn as cut squares where the cut plane
crosses them, from `verandaPosts`, a new station function in `@solstice/schema` that the 3D veranda shares. Only
Greenhollow's ground snapshot moved; it now measures 15230 across with the posts. Folded into
[drawing.md](wiki/drawing.md) and [status.md](wiki/status.md). Sheets in
[verify/2026-12-08-plan-porch](verify/2026-12-08-plan-porch/). Brief: [31](briefs/done/31-the-plan-sheet-draws-the-porch.md).

## 2026-12-08: The lowered rules and flags go back to the house defaults

`SunVector` moved to `packages/solar/src/vector.ts`, so `sky-map.ts` no longer imports the index that re-exports it
and `.dependency-cruiser.cjs` only extends the preset. `@dimforge/rapier3d-compat` left `packages/geometry` and its
knip entry went. The plan tools stopped writing refs during render: key listeners read state through `useEffectEvent`
and the resets run while rendering through a new `useChanged` hook, so the ESLint block that lowered the compiler
rules is gone. The tool tests pass unchanged, two new ones pin today's behaviour, and a 44-step Playwright drive of
the dev app gave the same tool state before and after. Folded into [decisions.md](wiki/decisions.md) and
[status.md](wiki/status.md). brief-board was not available in this session. Brief:
[32](briefs/done/32-the-lowered-rules-and-flags-go-back-to-the-house-defaults.md).

## 2026-12-08: Unslop the UI text and look

The 17 text rows from [ai-tells.md](wiki/ai-tells.md) and owner call 3 shipped as proposed: em dashes out of messages,
the two colon connectors and the two passives rewritten, "The API refused the save", "The API is not answering", and
"N assets loaded" with its docs lines. The HUD dot went, the "Context · instanced" divider went to 9.5 px, and the
Inspector's badge sets its capitals in CSS. Call 2: the 31 em dashes in the linter's messages went too, two of them
reworded. Call 1 kept the plain words and noted them in [glossary.md](wiki/glossary.md). Shots in
[verify/2026-12-08-unslop](verify/2026-12-08-unslop/). brief-board was not available in this session. Ships with the
next `node cli.ts solstice deploy`. Brief: [33](briefs/done/33-unslop-the-ui-text-and-look.md).

## 2026-12-11: Brief 35 filed, the frame over the bed and the plates on the blidar

Task 35 puts `hanging_picture_frame_02` back over Bedroom 1's headboard (task 30's glazing rule fixed its glass) in place
of the three carved plates, and stands the living room's three plates on the dresser's first shelf. The owner asked for
a third part, that picking a shot hands the keys to the view; it was already built (`focusAfterPick` on the shot menu,
tested in `apps/web/test/shot-menu-focus.test.tsx`), so it is not in the brief. Brief: [35](briefs/done/35-the-frame-hangs-over-the-bed-and-the-plates-stand-on-the-blidar.md).

## [2026-12-11] done | Task 34: dependency install scripts run only when approved

6aaf15b. house-style 1.7.0: `npm ci` fails on an install script `package.json` has not reviewed. root: no dependency has an install script, so no `allowScripts` list. See [the brief](briefs/done/34-house-style-1-7-0-install-scripts-run-only-when-approved.md).

## [2026-12-11] done | Task 35: the picture frame hangs over the bed and the plates stand on the blidar

22b31e5. `frame-bed-1` replaces the three plates over Bedroom 1's headboard, and `plate-1..3` stand on the dresser's first shelf. See [the brief](briefs/done/35-the-frame-hangs-over-the-bed-and-the-plates-stand-on-the-blidar.md).

## [2026-12-12] todo | Task 36 filed: the checkbox and the sliders show their focus ring

[36](briefs/done/36-the-checkbox-and-the-sliders-show-their-focus-ring.md) takes `outline-none` out of three class lists. The fix the todo named doesn't work, checked by compiling it.

## [2026-12-12] todo | Task 37 filed: security updates: zod and the test tools

The owner asked for an audit of every dependency, not only npm's, with upgrades where there is a known fault, the end of support or a fix we need. `npm audit` reports 13 findings here. [Task 37](briefs/done/37-security-updates-zod-and-the-test-tools.md) has the versions, the reasons and the checks. The new versions were only resolved in a copy of the lockfile; nothing was installed or changed here.

## [2026-12-12] todo | Task 38 filed: Node 26.15.0 and npm 11.21.3

The owner asked to move every repo to Node 26, and npm with it. [Task 38](briefs/done/38-node-26-15-0-and-npm-11-21-3.md) has the files and the versions; it comes after Task 37. npm 11.21.3 comes with Node 26, and npm 12 waits for Node 27. A trial run in a container passed. No code or version changed here.

## [2026-12-14] done | Task 36: the checkbox and the sliders show their focus ring

61fe078. `outline-none` left the checkbox's and the two slider thumbs' class lists. The thumbs also moved from `focus-visible:` to `has-focus-visible:`: Base UI's thumb is a `<div>` and focus lands on the range input inside it, so their ring never showed, with or without `outline-none`. Under Tab all four controls draw a solid accent ring; a click draws none. Folded into [status.md](wiki/status.md); [decisions-web.md](wiki/decisions-web.md) is at the 200-line limit, so the reason stays in the brief. Shots in [verify/2026-12-14-focus-rings](verify/2026-12-14-focus-rings/). brief-board was not available in this session. See [the brief](briefs/done/36-the-checkbox-and-the-sliders-show-their-focus-ring.md).

## [2026-12-14] progress | Task 37: zod 4.6.7 and happy-dom 21.0.4, house-style 1.9.0 still to come

0e144d0. Steps 2 and 3 of [the brief](briefs/done/37-security-updates-zod-and-the-test-tools.md): `zod` 4.6.7, `happy-dom` 21.0.4, and `ws`, `cross-spawn` and eslint's `minimatch` updated inside the lockfile's ranges. `npm audit` went from 13 to 8 moderate findings. The 8 left are `minimatch` 10.x under `eslint` 10.9.1 and `typescript-eslint` 8.72.2, which step 1 moves with house-style 1.9.0, and house-style 1.9.0 is not released yet. `npm ci` and `npm run check` pass, and the three scenes lint and build the same as before. The brief stays in `todo/` until step 1. brief-board was not available in this session.

## [2026-12-14] done | Task 38: Node 26.15.0 and npm 11.21.3

f4d583f. `.nvmrc` names 26.15.0, `engines` asks for Node `>=26` and npm `>=11.21.3`, and `@types/node` is on 26.6.12. README and getting-started say so. On Node 26.15.0, `npm ci` and `npm run check` pass with 1304 tests, as on 24, and the API and the editor run in the browser with no console error. Built on Task 37's steps 2 and 3; its step 1, house-style 1.9.0, is still open. Folded into [status.md](wiki/status.md). brief-board was not available in this session. See [the brief](briefs/done/38-node-26-15-0-and-npm-11-21-3.md).

## [2026-12-14] done | Task 37: security updates: zod and the test tools

d66b0d3, after 0e144d0. house-style 1.9.0 synced from `my-personal-skills` `3d9ea48` (no tag was pushed), with `eslint` 10.17.0 and `typescript-eslint` 8.75.0. One `minimatch` is left, 11.0.13, and `npm audit` reports 0, from 13. Rule 18, new in 1.8.0, found `outline-none` hiding the focus ring on the theme switch and the plan tools; it is gone from both, and Tab now draws the ring there. On the checked radio and the pressed tool the ring is the fill's own colour, so a todo has it: [the-focus-ring-hides-on-a-filled-radio-or-tool](todos/the-focus-ring-hides-on-a-filled-radio-or-tool.md). ESLint finds nothing new. `npm ci` and `npm run check` pass on Node 26.15.0 with 1304 tests, and the three scenes lint as before. Folded into [status.md](wiki/status.md). brief-board was not available in this session. See [the brief](briefs/done/37-security-updates-zod-and-the-test-tools.md).

## [2026-12-15] todo | Task 39 filed: the focus ring shows on a filled radio or tool

Promoted from the todo of 2026-12-14. The theme switch's checked radio and the pressed plan tool draw their inner ring in the accent they are filled with, so it never shows. The ring on a filled item takes the ink colour instead, as Lantern's state picker does; an outside ring would run over the next item of the segmented row. See [the brief](briefs/done/39-the-focus-ring-shows-on-a-filled-radio-or-tool.md).

## [2026-12-15] done | Task 39: the focus ring shows on a filled radio or tool

c676a24. `data-checked:focus-visible:outline-accent-ink` on the theme radio and `data-pressed:focus-visible:outline-accent-ink` on the plan tool; the ring stays inside at 2 px. In the browser, dark and light: Tab to the checked radio and the pressed tool gives a solid 2 px ring whose `outlineColor` is the `--color-accent-ink` value (rgb(26, 18, 4) dark, rgb(255, 255, 255) light); an unfilled tool reached by arrow keys keeps the accent ring; a click draws none. Shots (3x) in [verify/2026-12-15-filled-focus-rings](verify/2026-12-15-filled-focus-rings/). `npm run check` passes, 1304 tests in 75 files before and after. See [the brief](briefs/done/39-the-focus-ring-shows-on-a-filled-radio-or-tool.md).

## [2026-12-21] done | Task 40: house-style 1.10.0, the vendored check and fast check

a7376fa. house-style 1.10.0 synced. `check` and `check:fast` call the vendored `check.mjs` and `check-fast.mjs`; the repo's own `scripts/check.mjs` and `scripts/check-fast.mjs` are deleted, and knip no longer lists `scripts/*.mjs`. The gate's steps pass; `test` flaked on 5 s timeouts under heavy machine load and passes alone with a longer timeout (1304 tests). See [the brief](briefs/done/40-house-style-1-10-0-the-vendored-check-and-fast-check.md).

## [2026-12-22] security | Vite 8.3.8

From 8.3.5. GHSA-p4f5-76q4-ffq7 (critical): a dev server reachable from the network could be made to run code. Only the dev server and the build use Vite, so nothing needs a deploy. `npm run check` and the build pass.

## [2026-12-22] todo | Tasks 41 to 43 filed: an improvements sweep

Agents read this repo on 2026-12-22 for faults, dead code and structure, and each finding was read again in the code
before it became a brief. Nothing was built.

- [Task 41](briefs/done/41-unsaved-edits-ask-before-they-go.md), Unsaved edits ask before they go: picking another
  scene dropped the drawing and its undo history.
- [Task 42](briefs/done/42-a-drag-that-moves-nothing-leaves-the-history-alone.md), A drag that moves nothing leaves
  the history alone: dragging a roof emptied Redo and added an empty Undo step.
- [Task 43](briefs/done/43-a-misspelled-time-zone-is-refused-by-the-schema.md), A misspelled time zone is refused by
  the schema: it passed the linter and broke the editor.

## [2026-12-22] done | Task 42: a drag that moves nothing leaves the history alone

Dragging a roof, slab or room no longer adds an empty Undo step or empties Redo; `editDocument` takes a change that returns `false`. See [the brief](briefs/done/42-a-drag-that-moves-nothing-leaves-the-history-alone.md).

## [2026-12-22] done | Task 41: unsaved edits ask before they go

Another scene and New house ask Save, Discard or Cancel while the scene is unsaved, and a reload gets the browser's question. See [the brief](briefs/done/41-unsaved-edits-ask-before-they-go.md).

## [2026-12-22] done | Task 43: a misspelled time zone is refused by the schema

A time zone name that does not exist is now a schema error; the repo's four scene files validate. See [the brief](briefs/done/43-a-misspelled-time-zone-is-refused-by-the-schema.md).

## [2026-12-23] todo | Tasks 44 to 46 filed: the third improvements sweep

The editor was run in a copy, under the dev server with the API beside it, in headless Chromium with software
rendering, and each finding was run a second time and checked in the code before it became a brief. Nothing was
built. A finished render was not produced: the sizes were read off the canvas.

- [Task 44](briefs/done/44-a-changed-scene-file-leaves-the-open-scene-alone.md), A changed scene file leaves the open
  scene alone: under `npm run dev`, saving a scene or rebuilding the scenes no longer empties the open editor.
- [Task 45](briefs/done/45-save-says-what-happened-and-never-writes-blind.md), Save says what happened and never
  writes blind: Save downloads the scene when the API is stopped, a second press no longer reports a false conflict,
  and a scene opened without the API is compared with the file before it is written.
- [Task 46](briefs/done/46-a-render-keeps-the-size-it-was-asked-for.md), A render keeps the size it was asked for: a
  render is taken at its own width and height on every screen, and a resized window or an opened plan no longer
  restarts it.

## [2026-12-23] blocked | Task 47 filed: a browser without WebGL is told so, waits for its drawing

One thing the third improvements sweep left as a question, which the owner answered on 2026-12-23: yes, the 3D area
says so in one sentence, drawn first. The blank page was proved by the sweep's script against a copy. The rest was
read in the code. Nothing was built, and the drawing is still to be made.

- [Task 47](briefs/done/47-a-browser-without-webgl-is-told-so.md), waits for its drawing, A browser without WebGL
  is told so: where the 3D view would be, one sentence says the browser cannot draw it, and the toolbar, the plan, the
  scene tree, the inspector and Save keep working.

## [2026-12-23] unblocked | Task 47: the owner's yes to the drawing, free to build

The owner answered on 2026-12-23: yes to the drawing as drawn, the sentence included.

- [Task 47](briefs/done/47-a-browser-without-webgl-is-told-so.md): a browser without WebGL is told so. The pictures
  and their README are in `design/47-a-browser-without-webgl-is-told-so/`, and the task names the drawing.

Moved from `blocked/` to `todo/`.

## [2026-12-23] done | Task 47: a browser without WebGL is told so

A browser without WebGL showed a blank page. Now the 3D area says it cannot draw, the six controls that need it are off, and the plan, the tree, the inspector, Save and the sun study work. See [the brief](briefs/done/47-a-browser-without-webgl-is-told-so.md).

## [2026-12-23] todo | The toolbar's last button is cut off at 1280 px

"Render all" runs off the right edge in every 1280 px picture of the day, with and without WebGL. Filed as
[a todo](todos/the-toolbar-is-cut-off-at-1280.md), with two smaller things task 47's builder saw: a dropped model that
may sit 1 cm inside the floor finish, and two status lines about the path tracer in a software browser. The status
page no longer names a commit of `origin/main`.

## [2026-12-24] done | Task 44: a changed scene file leaves the open scene alone

Under `npm run dev` a Save, `npm run scenes` or a hand edit emptied the open editor. The page now keeps its scene, its unsaved edits and its undo history, and a reload shows the new file. See [the brief](briefs/done/44-a-changed-scene-file-leaves-the-open-scene-alone.md).

## [2026-12-24] done | Task 45: Save says what happened and never writes blind

With the API stopped, Save downloads the file as the docs say. Two presses no longer report a conflict with themselves, a scene opened without the API is compared with its file before it is written, and a late refusal opens no dialog over another scene. See [the brief](briefs/done/45-save-says-what-happened-and-never-writes-blind.md).

## [2026-12-24] todo | Three save cases that tasks 44 and 45 left

A save whose answer is lost reads as a conflict the next time, a file that holds no valid scene is missing from the
API's list, and a waiting save with errors names no scene. Filed as
[a todo](todos/three-save-cases-the-save-briefs-left.md), with what the two tasks did not check.

## [2026-12-24] done | Task 46: a render keeps the size it was asked for

A render is drawn at its own width and height on every screen, a resized window or an opened plan leaves it running, and
the viewport is fitted again when it ends. Ships with the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/46-a-render-keeps-the-size-it-was-asked-for.md).

## [2026-12-24] todo | Three things seen around a render

The overlay shows parts of a sample, the footer keeps "Loading the renderer…" after a cancel, and a render cancelled
while its scene is being prepared keeps the canvas until that ends. Filed as
[a todo](todos/three-things-seen-around-a-render.md), with what task 46 did not check.

## [2026-12-24] todo | Tasks 48 to 57 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-24 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 48](briefs/done/48-a-save-whose-answer-was-lost-goes-on.md), A Save whose answer was lost goes on the next
  time: a save whose answer was lost no longer reads as a conflict with itself the next time.
- [Task 49](briefs/done/49-a-refused-save-says-so-while-its-scene-is-open.md), A refused Save says so while its scene
  is still open: a save of a document with errors is refused at the press, not after the save before it.
- [Task 50](briefs/done/50-a-bundled-scene-says-when-its-file-could-not-be-read.md), A bundled scene says when its
  file could not be read: a bundled scene whose file on disk can't be read opens with the sentence that says so.
- [Task 51](briefs/todo/51-a-scene-file-that-cannot-be-read-stays-in-the-picker.md), waits for its drawing, A scene
  file that cannot be read stays in the picker: a drawn scene whose file can't be read is still named in the scene
  picker, with its fault.
- [Task 52](briefs/done/52-the-footer-says-a-cancelled-render-was-cancelled.md), The footer says that a cancelled
  render was cancelled: after a cancelled render the footer no longer says that the renderer is loading.
- [Task 53](briefs/done/53-a-cancelled-render-gives-the-view-back-at-once.md), A cancelled render gives the 3D view
  back at once: a render cancelled while its scene is being prepared ends at once, and the view isn't left stretched.
- [Task 54](briefs/todo/54-the-words-shown-during-a-render-are-right.md), waits for its drawing, The words shown
  during a render are right: the render overlay counts whole samples, and the footer stops saying that the renderer is
  loading once it runs.
- [Task 55](briefs/done/55-drop-to-floor-stands-on-the-finish-and-the-rug.md), Drop to floor stands a model on the
  finish and the rug: a dropped model stands on the floor finish or the rug, no longer 1 or 2 cm inside it.
- [Task 56](briefs/todo/56-the-toolbar-fits-a-1280-px-window.md), waits for its drawing, The toolbar fits a 1280 px
  window: Context and Colliders moved into the View menu, and the toolbar fits a 1280 px window.
- [Task 57](briefs/done/57-the-status-page-says-what-software-rendering-does.md), The status page says what software
  rendering does: the status page no longer says that a software browser can't start the path tracer.

## [2026-12-25] unblocked | Task 51: the owner's yes to the drawing

[Task 51](briefs/todo/51-a-scene-file-that-cannot-be-read-stays-in-the-picker.md) is free to build. The pictures and
their README are in `design/51-a-scene-file-that-cannot-be-read-stays-in-the-picker/`. Moved from `blocked/` to
`todo/`.

## [2026-12-25] unblocked | Task 54: the owner's yes to the drawing

[Task 54](briefs/todo/54-the-words-shown-during-a-render-are-right.md) is free to build. The pictures and their README
are in `design/54-the-words-shown-during-a-render-are-right/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] unblocked | Task 56: the owner's yes to the drawing

[Task 56](briefs/todo/56-the-toolbar-fits-a-1280-px-window.md) is free to build. The pictures and their README are in
`design/56-the-toolbar-fits-a-1280-px-window/`. Moved from `blocked/` to `todo/`.

## [2026-12-25] done | Task 48: a Save whose answer was lost goes on the next time

When the API had written the file and its answer never came, the next Save said that the file changed on disk. The page
now reads the file, and goes on if it holds what the page itself sent. A change by hand still opens the dialog. See
[the brief](briefs/done/48-a-save-whose-answer-was-lost-goes-on.md).

## [2026-12-25] done | Task 49: a refused Save says so while its scene is still open

A Save of a document with errors says so at the press, also while an earlier Save is on its way. When another scene is
open by the time that one ends, nothing is said about the old scene. See
[the brief](briefs/done/49-a-refused-save-says-so-while-its-scene-is-open.md).

## [2026-12-25] done | Task 50: a bundled scene says when its file could not be read

With the API running, the page asks for a bundled scene's file too. If the file can't be read, the bundled copy opens
and the footer says so, also after the models have loaded. See
[the brief](briefs/done/50-a-bundled-scene-says-when-its-file-could-not-be-read.md).

## [2026-12-25] done | Task 52: the footer says that a cancelled render was cancelled

At the press on Cancel or Escape the footer says "Render cancelled". It used to go on saying that the renderer was
loading. Ships with the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/52-the-footer-says-a-cancelled-render-was-cancelled.md).

## [2026-12-25] done | Task 57: the status page says what software rendering does

The page said twice that a software browser never compiles the path tracer. It does, slowly: a tiny render ends, and a
real one needs the graphics chip. See
[the brief](briefs/done/57-the-status-page-says-what-software-rendering-does.md).

## [2026-12-25] todo | What the brief on a lost answer left

Four save cases that were read in the code and not run; the first can lose a hand edit made in one short moment. See
[the todo](todos/what-the-lost-answer-brief-left.md).

## [2026-12-25] done | Task 53: a cancelled render gives the 3D view back at once

Cancel during "Building BVH" now ends the render at the press. Until now the overlay stayed and the 3D view was drawn
stretched until the build had ended. Ships with the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/53-a-cancelled-render-gives-the-view-back-at-once.md).

## [2026-12-25] done | Task 55: drop to floor stands a model on the finish and the rug

A model that comes to rest on a slab is put on the highest finish or rug under it. It used to end 1 or 2 cm inside it.
Scenes that are already saved don't change. Ships with the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/55-drop-to-floor-stands-on-the-finish-and-the-rug.md).

## [2026-12-25] done | Task 51: a scene file that cannot be read stays in the picker

A drawn house whose file can't be read keeps a dimmed row in the scene picker, with "cannot be read". It used to
disappear, as if it had been deleted. The live site has no API, so nothing changes there. See
[the brief](briefs/done/51-a-scene-file-that-cannot-be-read-stays-in-the-picker.md).

## [2026-12-25] done | Task 54: the words shown during a render are right

The overlay counts whole samples, "2 / 2,000" where it said "2.889 / 2,000". The footer says "Loading the renderer…" only
until the renderer's code has come, then "Path tracing", or "Rendered 1 of 4" in a queue. Ships with the next
`node cli.ts solstice deploy`. See [the brief](briefs/done/54-the-words-shown-during-a-render-are-right.md).

## [2026-12-25] done | Task 56: the toolbar fits a 1280 px window

Context and Colliders moved into the View menu, and the gaps went from 12 to 10 px. "Render all" is whole and no button
breaks its words. A long file name is cut in the scene picker, and its title gives it whole. Ships with the next
`node cli.ts solstice deploy`. See [the brief](briefs/done/56-the-toolbar-fits-a-1280-px-window.md).

## [2026-12-27] todo | Tasks 58 to 64 filed: the open todos become briefs

The owner had the Backlog's open todos read on 2026-12-27 and asked for every item to be built, with two rules: stored
data stays as it is, and a person sees no difference without an approved drawing. Each item was checked again in the
code before it became a brief. Nothing was built.

- [Task 58](briefs/done/58-a-finished-render-leaves-nothing-on-the-graphics-chip.md), A finished render leaves nothing
  on the graphics chip: three renders in a row leave the graphics memory as it was after the first.
- [Task 59](briefs/done/59-a-drop-keeps-x-and-z-when-the-model-did-not-slide.md), A drop to the floor changes only the
  height of a model that did not slide: drop to floor leaves x and z as they were typed when the model didn't slide.
- [Task 60](briefs/done/60-the-view-buttons-title-is-right-about-the-context.md), waits for its drawing, The View
  button's title is right about what a render leaves out: the View button's title says that a render follows Context.
- [Task 61](briefs/done/61-the-unused-checkbox-goes.md), The checkbox that no screen uses is gone: the unused Checkbox
  wrapper is gone.
- [Task 62](briefs/done/62-a-scene-files-version-belongs-to-the-text-it-came-with.md), A hand edit in the moment of a
  read or a save is not written over: the version of a scene file is taken before it is read, and from the file that
  was written.
- [Task 63](briefs/done/63-a-write-that-ended-in-an-error-is-still-the-pages-own.md), A save or a new house that was
  written before the error is known as the page's own: after a 500 or a lost answer the page knows its own write, also
  for a new house.
- [Task 64](briefs/done/64-a-page-on-another-address-can-save-with-a-version.md), A page on another address than the
  API can save, with the file's version: the API names PUT and the version header to a page on another address.

## [2026-12-27] done | Task 59: a drop to the floor changes only the height

A model that didn't slide keeps its X and Z to the last digit when it is dropped. The file's diff used to get two changed
numbers that nobody meant. Scenes that are already saved don't change. Ships with the next `node cli.ts solstice deploy`.
See [the brief](briefs/done/59-a-drop-keeps-x-and-z-when-the-model-did-not-slide.md).

## [2026-12-27] done | Task 61: the checkbox that no screen uses is gone

The wrapper had no user since Context and Colliders moved into the View menu. The camera still leaves Space to anything
with the role `checkbox`. Nothing changes on the screen. See [the brief](briefs/done/61-the-unused-checkbox-goes.md).

## [2026-12-27] done | Task 64: a page on another address than the API can save

A web app built with `SOLSTICE_API_BASE` can now send a Save, and it carries the file's version, so a file that changed
in between is still refused. The live site has no API, so nothing changes there. See
[the brief](briefs/done/64-a-page-on-another-address-can-save-with-a-version.md).

## [2026-12-27] done | Task 62: a hand edit in the moment of a read or a save is not written over

The API handed out the time of whatever file was there after it had read or written one. An edit that came in between got
its own time given to the page, and the page's next Save wrote over it. That Save is now refused as stale. The live site
has no API, so nothing changes there. See
[the brief](briefs/done/62-a-scene-files-version-belongs-to-the-text-it-came-with.md).

## [2026-12-27] done | Task 63: a write that ended in an error is known as the page's own

A Save after a 500 that came when the file was already written goes on, without the dialog about a change on disk. New
house pressed again after its answer was lost opens the house that the first press made. The live site has no API, so
nothing changes there. See [the brief](briefs/done/63-a-write-that-ended-in-an-error-is-still-the-pages-own.md).

## [2026-12-27] done | Task 58: a finished render leaves nothing on the graphics chip

Every finished render of Greenhollow kept about 440 MB on the graphics chip: the array with the scene's textures, the
shadow map of the copied sun and the lights' texture. Now the second and the third render leave the numbers of the
first. Ships with the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).

## [2026-12-27] unblocked | Task 60: the owner's yes to the drawing

[Task 60](briefs/done/60-the-view-buttons-title-is-right-about-the-context.md) is free to build. The owner chose the
shorter sentence, B: "How the viewport draws the scene. Renders follow only Context, the scene file none of it." The
pictures, their README and the sketch are in `design/60-the-view-buttons-title-is-right-about-the-context/`. Moved
from `blocked/` to `todo/`.

## [2026-12-27] done | Task 60: the View button's title is right about what a render leaves out

The title now says "How the viewport draws the scene. Renders follow only Context, the scene file none of it." Before, it
said that a render ignores everything in that menu, and with Context off a render has no neighbourhood either. Ships with
the next `node cli.ts solstice deploy`. See
[the brief](briefs/done/60-the-view-buttons-title-is-right-about-the-context.md).

## [2026-12-29] todo | Tasks 65 to 66 filed: the open todos, sorted

Every open todo was read against today's code. What was already repaired is closed, what waits on something outside
stays, and the rest became these briefs. Nothing was built.

- [Task 65](briefs/done/65-a-write-sent-twice-is-the-pages-own.md), A Save or a New house that the browser sent twice
  is known as the page's own: a Save or a New house that the browser sent twice no longer looks like somebody else's.
- [Task 66](briefs/done/66-an-edit-during-a-save-stays.md), A hand edit made while the API writes the new file is not
  written over: a file that is edited by hand while the API writes the new one is not written over.

## [2026-12-29] done | Task 65: a write that the browser sent twice is known as the page's own

When a kept-open connection closes too early, the browser sends the same Save or New house again, and the page gets only
the second answer. A Save now looks into the file before it says that somebody changed it. A New house carries a key, and
the API gives the same key its first answer again. The live site has no API, so nothing changes there. See
[the brief](briefs/done/65-a-write-sent-twice-is-the-pages-own.md).

## [2026-12-29] done | Task 66: a hand edit made during a save is not written over

The API looked at the scene file, wrote the new text beside it and then put that in its place, over whatever had happened
in between. It now looks a second time right before the swap, and refuses. That holds for an edit, for a file that was
deleted and for a file that was put where a new house goes. The live site has no API, so nothing changes there. See
[the brief](briefs/done/66-an-edit-during-a-save-stays.md).

## [2026-12-31] maintenance | mise.toml beside .nvmrc

`mise.toml` names Node 26.15.0 beside `.nvmrc`, because mise doesn't read that file by itself. `mise install` and
`nvm install` now give the same Node, and a change of the version changes both files.
