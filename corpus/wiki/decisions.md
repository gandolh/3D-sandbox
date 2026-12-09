---
summary: Locked technical and design calls with the reasons behind them — read before proposing an alternative, so settled trade-offs are not relitigated.
updated: 2026-11-11
---

# Decisions

All settled 2026-09-11 in a design session held before any code existed. Changing
one requires an explicit revisit and a `log.md` note.

## WebGL2, not WebGPU
_2026-09-11_ — The renderer is `THREE.WebGLRenderer`. No `three/webgpu`, no TSL
node materials, for the life of the project.
Rejected: WebGPU (strategically the better direction, and three 0.185.1 ships the
build). **Why**: `three-gpu-pathtracer` is built on WebGL 2 and its entry point is
`new WebGLPathTracer(renderer: WebGLRenderer)`. Photoreal renders are the stated
goal of the project; TSL is a means to an end we do not need. This is a forced
consequence, not a preference — record it or it looks arbitrary.

## Imperative three.js, no React Three Fiber
_2026-09-11_ — A `SandboxEngine` class owns renderer, scene, camera and loop.
React renders chrome only.
Rejected: R3F 9.7.0 + drei 10.7.8, which would have supplied `TransformControls`,
`Grid` and `GizmoHelper` free. **Why**: the scene graph is *derived output* — a
generator compiles the document into meshes — so declaring it in JSX means writing
a compiler that emits React elements. R3F also pins `react >=19 <19.3`, costing
React 19.3.0 for nothing, and both the path tracer and rapier want direct control
of the loop. `three/addons` supplies the controls drei wraps.

## Parametric-semantic document, not mesh CSG
_2026-09-11_ — Documents store architectural meaning (`Wall`, `Opening`, `Roof`,
`Slab`); geometry is derived.
Rejected: a primitive-plus-boolean-tree model (what VibeCAD does), and a true
B-rep kernel (`replicad`/OpenCascade). **Why**: mechanical parts have no shared
vocabulary, so VibeCAD must be general; houses do have one. Semantics make the
document small enough to hand-author, make physics colliders derivable for free, and
keep editing coherent — dragging a wall re-derives its openings instead of
orphaning them. A B-rep kernel is multi-MB WASM for fillets a house does not need.

## Two fidelity tiers
_2026-09-11_ — `subject` is parametric and editable; `context` is instanced scatter.
Rejected: one uniform representation where a forest is just many placements.
**Why**: a photoreal tree is 50–200k triangles; 300 of them is tens of millions,
which makes the path tracer's BVH build unusable. Not an optimisation — the
difference between the render button working and not.

## No LLM inside the application
_2026-09-11_ — No `@anthropic-ai/sdk` dependency. Authoring happens in the repo.
Rejected: an in-app agent panel (VibeCAD's model). **Why**: the hard design problem
is the typed vocabulary of operations that can build a house, and that is identical
either way. Getting it right makes an agent a thin later addition; getting it wrong
cannot be rescued by prompting. The architecture stays agent-ready because the tool
vocabulary *is* the document.

## Scene files are truth; SQLite is a derived index
_2026-09-11_ — Scene JSON lives as repo files. SQLite holds only metadata that can
be recomputed by rescanning, plus a disposable table for UI state.
Rejected: database-as-truth, and a files/DB round-trip with export.
**Why**: scenes are hand-edited outside the app as a matter of routine. If the
database held anything authoritative, every hand-edit would desync it. Derived
means the app just notices and re-reads. Git becomes version control for scenes
for free, and every save is a reviewable diff.

## Validation is a linter, not a schema
_2026-09-11_ — Zod parsing is followed by a semantic pass; invalid documents are
never written.
**Why**: documents are AI-authored. The failures that occur are referential and
geometric — an opening on a nonexistent wall, a window taller than its wall — and
no amount of `z.object()` catches those.

## TypeScript authors, JSON ships
_2026-09-11_ — Builders are TypeScript modules; a build step emits canonical JSON.
**Why**: hand-authoring a picket fence as forty literals is untenable, so authoring
needs loops and helpers. Shipping a TypeScript evaluator into the runtime would be
absurd, and the API must store inert data.

## The browser draws building parts, never free geometry
_2026-10-21_ — The browser may draw walls, openings, rooms, slabs and roofs into
a scene, with CAD habits (plan view, snapping, typed lengths, undo). It never
draws loose lines, shapes or meshes. A house started in the browser is a
`*.scene.json` with no TypeScript source, created and saved through `apps/api`.
Replaces: "the browser does not originate scenes, and there are no freehand CAD
drawing tools" ([overview.md](overview.md), 2026-09-11).
Rejected: forking CADCraft (a 2D Rust AutoCAD clone with no building parts, no
3D, and upstream growing by tens of thousands of lines a week); drawing in
CADCraft and importing DXF (two apps, and DXF has no levels or roofs); free
geometry in the browser; saving drawings as generated TypeScript.
**Why**: the owner wants to draw a house in a program that feels like CAD
(2026-10-21; how it was built is [drawing.md](drawing.md)). Architects' house tools (Revit, ArchiCAD) already work on building
parts, which is the model "Parametric-semantic document" chose, so the CAD
feel is interaction on top of it, not a new kernel. Drawing only parts keeps
the linter, the plan, colliders and the sun working on everything drawn.
- *Consequence*: the feel copies Revit and ArchiCAD (pick a tool, click points,
  type a length or angle), not AutoCAD's command line.
- *Consequence*: "TypeScript authors, JSON ships" has an exception: a drawn
  scene's JSON is its only source, and `npm run scenes` never touches it.
  Drawing in a scene with a builder is allowed, but the browser warns first.

## Degrees in documents, radians internally
_2026-09-11_ — Angles are degrees on disk and on screen, radians past the schema
boundary. Metres, Y-up, right-handed.
**Why**: documents are written by hand. Y-up because fighting three.js's native
axis means fighting every addon.

## The compass: +X east, −Z north
_2026-10-07_. With +Y up, north is −Z and east is +X. Azimuth and wall bearing
0/90/180/270 point −Z/+X/+Z/−X, and seen from above the sun turns clockwise.
`directionFrom` (solar) and `wallBearing` (schema) share it, and a solar test
holds the two together. The plan drawing, `setWallBearing` and `rect()` follow
it. Built on 2026-10-07.
Rejected: +Z north, the convention until then. With +X east and +Y up it is a
mirror image: the sun swept anticlockwise and a plan copied from paper was
built reversed. Also rejected: flipping east instead, which keeps the mirror,
and documenting "x is west" forever.
**Why**: one sign in one place, and a paper plan transcribes as x = east
without thinking.

## Shared primitives live in `@solstice/schema/derive`, not a new package
_2026-09-12_ — Any computation the **generator** and its **checker** both need
goes in `packages/schema/src/derive/`, under two rules: no `three` import, and at
least two callers in different packages.
Rejected: a new leaf package `@solstice/primitives` that both `schema` and
`geometry` would depend on.
**Why**: the dependency direction is `geometry → schema` and `physics → schema`
with nothing depending on `geometry`. That is right and stays — but it left every
shared computation homeless, so each one was copied into its checker, and a
checker holding its own copy of the generator's constant is not checking the
generator. It is checking itself. Eight of these had accumulated; one had a wall's
mesh and its collider free to rotate apart, and two of them had already diverged.

The honest objection is that "the document schema" and "geometric facts every
consumer needs" are different jobs, and a new leaf package would keep them
separate. It was rejected because the functions in question are *facts about
document entities* — a wall's angle, a field's instance count, a scene's wall
count — which is the job `schema` already does; `geometry.ts` and `scatter.ts`
were already there. A fourth package would add a build edge and a publish target
to move code between two files that both already live in `schema`. The `derive/`
folder and its two rules are the boundary instead, and they are cheap to enforce
by reading.

## Visual direction: Darkroom
_2026-09-11_ — Near-black chrome, hairline separation, sun-amber accent.
Rejected: "Drawing Set" (paper ground, drafting overlays) and "Gallery" (inset
viewport, generous light chrome) — both mocked up and compared.
**Why**: a path-traced render cannot be judged for exposure against a light
surround, and producing renders is the goal. B's annotation vernacular returns as a
toggleable overlay; C's inset viewport returns as a render mode.
Light theme is a deliberate concession: chrome lightens, the viewport keeps a dark
matte, and the render is identical in both themes.

## npm workspaces with exact pins
_2026-09-11_ — One lockfile, `save-exact=true`, no `^` or `~` anywhere.
**Why**: the user asked for fixed versions. The stack has live compatibility
edges — `@types/three` trails `three` by a minor, and R3F's React ceiling was the
kind of thing a caret range hides until it breaks.

## `node:sqlite`, not a native SQLite driver
_2026-09-11_ — The derived index uses Node's built-in `node:sqlite`.
Rejected: `better-sqlite3@13.0.3`, which has a stable API but is a native module.
**Why**: the index is derived and disposable — deleting it costs a rescan and
nothing else — so an experimental API carries almost no risk here, while a native
module means a compile step on every machine and on the VPS. It prints an
`ExperimentalWarning`; that is the entire cost. Revisit if the index ever holds
anything that cannot be recomputed.

---

Decisions about **how wall geometry is built and cached** (the per-wall
cache, mitred ends) live in [decisions-geometry.md](decisions-geometry.md).
Decisions about **how a scene is modelled and authored** — roof association,
material colour, plot orientation, the asset manifest, schema versioning — live
in [decisions-scene.md](decisions-scene.md). Decisions about **`apps/api`'s code** — the house structure, what
waits until it is deployed, the error body — live in [decisions-api.md](decisions-api.md). This page is the stack.

## Agents get a CLI; no constraint solver
_2026-11-06_ — Of SolidCraft and CADCraft (compared in brief 02), Solstice
takes one idea: a scene reachable from outside the app, starting with a
headless CLI that lints a scene file and draws its plan (brief 03). An MCP
server over it is a later "if wanted". Rejected: forking, vendoring or
depending on either project; a constraint solver (dimension-driven walls
would go to a grill first); DXF plan export and glTF export until someone
needs them. **Why**: the document is already the tool vocabulary ("No LLM
inside the application"), so an agent needs a checked loop, not a second
kernel; both projects were about four weeks old and growing by agents at
high speed.
- *Built* 2026-11-06: `npm run solstice -- lint|plan <file>` over a shared
  package, `@solstice/scene-tools`, which the scene build uses too
  ([scene-tools.md](scene-tools.md)).

## One toolchain: Prettier and ESLint replace Biome
_2026-11-11_ — The repo moved to the estate's harness (the vendored `house-style` copy): Prettier at width 120
(trailing commas), typed ESLint with typescript-eslint, TypeScript 6.0.3, knip and dependency-cruiser in
`npm run check:conventions`, and a root `CLAUDE.md` with `.claude/rules/`. `@biomejs/biome` and `biome.json` are gone.
**Why**: the estate keeps one toolchain. **Gained**: the six typed rules, the React compiler rules, the vitest
rules, `no-process-env`, `no-console`, default-export and TODO rules, `!` as an error in source, and a typecheck
of the tests, asset scripts and Vitest config (`typecheck:tests`, which found three errors). **Lost**: lint in
0.2 s (now about 28 s), `organizeImports` (import order is not enforced; `simple-import-sort` would reorder 105
files), the `noArrayIndexKey` and `useIndexOf` checks, and `jsx-a11y` (no ESLint 10 support), so the `autoFocus`
uses are caught by a `no-restricted-syntax` selector. `useButtonType` and `noDangerouslySetInnerHtml` carry over
as selectors. Source `!` is replaced by `itemAt` from `@solstice/schema`. The plan tools' compiler-rule findings
(18) were warnings until the tools were reworked on 2026-12-08: their key listeners read state through
`useEffectEvent` and their resets happen while rendering, so the rules are errors there too.

The web app's controls (Base UI under `components/ui/`, the theme switch) are in [decisions-web.md](decisions-web.md).
