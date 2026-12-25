---
summary: Layer map, dependency direction, apps/api's layout, and the document-to-pixels pipeline — how a scene JSON file becomes a rendered image.
updated: 2026-12-25
---

# Architecture

## Dependency direction

```
scenes/src/*.ts   (authoring, TypeScript builders)
      │  emit
      ▼
scenes/*.scene.json      ← the only source of truth
      │  validate + lint
      ▼
packages/schema          ← depends on nothing but zod
      │
      ├──► packages/geometry   (document → three.js meshes; CPU only, no GL)
      ├──► packages/solar      (site + clock → sun, sky, lighting; suncalc)
      ├──► packages/physics    (document → colliders; rapier, headless)
      ├──► packages/drawing    (document → SVG floor plan; no three, no DOM)
      │         │
      │         └──► apps/web  (the four above → WebGL2 → path tracer)
      │
      ├──► packages/scene-tools  (a scene file → lint with the build's options,
      │         │                  plan SVG; reads assets/; source, not dist/)
      │         └──► scenes/build.ts, apps/cli  (npm run solstice -- lint|plan)
      │
      └──► apps/api            (Fastify; validates on write, never stores invalid)

assets/                  ← manifest, download list, impostor bake harness
      └──► assets-src/   (downloads: gitignored except the baked atlases)
```

`apps/web` opens what `apps/api` lists when it answers, and the three scenes
bundled at build time when it does not, so the static deploy still works. A
scene drawn in the browser has no builder; the listing's `hasBuilder` is how
the editor knows to warn before drawing in one the next scene build would
overwrite (2026-10-27).

`packages/scene-tools` works on a scene *file* for callers outside the app,
and ships TypeScript source run by Node rather than a `dist/`, because it reads
the asset lists in `assets/` where they are (2026-11-06,
[scene-tools.md](scene-tools.md)).

`packages/schema` is the bottom of the stack and must stay free of three.js,
React, and Fastify. Inside it, `src/derive/` is the home for any computation a
**generator and its checker both need** — a wall's angle and its mitred
outline, a field's instance count, a scene's room areas — under two rules: no `three` import, and two
callers in different packages. See `decisions.md`; it exists because nine such
computations had drifted into duplicate copies, each living in the code that
checked the other.

`packages/drawing` is the second output path and deliberately parallel to
`geometry` rather than layered on it: a plan is a **horizontal section rendered
as vectors**, not a view of meshes, and it has to be producible on a machine
with no GPU. That constraint is what lets the whole drawing be asserted in
tests — line weights, door swings, room labels — rather than eyeballed. Its
marks live in `linework.ts` in world metres (`wallSolids`, `openingMark`), and two
surfaces project them: `planSvg` onto the 1:100 sheet in millimetres, and the web
app's plan view onto the screen in pixels, so the two cannot disagree about a jamb
or a swing (2026-10-27, [drawing.md](drawing.md)). `packages/geometry` sits above it and depends on three.js but
**never on a WebGL context** — geometry construction and CSG are pure CPU work, so
the generator is testable headlessly in Node. That is why triangle counts, opening
cuts and scatter determinism have real tests rather than a screenshot someone
squinted at.

## `apps/api`

The estate's code structure (2026-11-11, [decisions-api.md](decisions-api.md)):

```
apps/api/src/
  server.ts            loadConfig, buildApp, listen; the only file that listens
  app.ts               buildApp(config, options): the zod compilers, the plugins, the features, onClose
  config.ts            the one reader of the environment: a zod parse into Config, or a ConfigError
  plugins/cors.ts      the named-origins CORS policy (fastify-plugin)
  plugins/errors.ts    the error handler and the 404 handler (fastify-plugin)
  lib/api-error.ts     ApiError and the code-to-status table; no Fastify import
  features/health/     GET /api/health
  features/scenes/     the six scene routes, their zod schemas, the errors, the file store (files.ts)
                       and the derived index (index-db.ts), used through index.ts
apps/api/test/         inject() tests: the routes, the errors, the config, the byte compare
```

Each feature is an encapsulated plugin that names the options it takes (the config and the index); none imports
`app.ts`. Every route declares its schemas through `@fastify/type-provider-zod`, and `check-structure` runs strict
in `npm run check:conventions`.

## The pipeline

1. **Author** — a TypeScript builder module composes a `SceneDocument`. Loops and
   helpers are available here and only here.
2. **Emit** — a build step writes canonical JSON. The runtime never sees TypeScript.
3. **Validate** — Zod parses the shape; the **linter** then checks what Zod cannot
   (see below). An invalid document is never written and never loaded.
4. **Generate** — a generator compiles the semantic document into three.js meshes.
   Walls become solids, openings are cut with `three-bvh-csg`, roofs are lofted
   from a footprint and pitch.
5. **Light** — `suncalc` turns date, time and site coordinates into a sun vector;
   a matched HDRI provides image-based lighting.
6. **Render** — the real-time WebGL2 viewport for work; `three-gpu-pathtracer` for
   the final progressive still, which downloads to the user's machine.
   In a browser without WebGL (2026-12-23) `Viewport.tsx` shows one sentence where the
   canvas was, and `webgl: false` in the store turns off the four toolbar controls only
   the 3D view answers. The player and the asset sizes sit in an effect of their own,
   because the timeline, the inspector and Drop to floor use them without an engine; only
   the models are loaded then. Nothing checks for WebGL beforehand: three.js's own failure
   on the real canvas is the answer, a trial canvas could get a context where the real one
   doesn't, and it would cost every visitor a second one. Any other error is thrown on.

## Two fidelity tiers

The document splits into `subject` and `context` (see
[glossary.md](./glossary.md)). This is not cosmetic — path-tracer cost scales with
triangle count, and a photoreal tree is 50–200k triangles. `subject` is
parametric, editable, and fully detailed. `context` is declarative scatter
(`ScatterField`, `BuildingMass`, `RoadNetwork`) realised through `InstancedMesh` at
reduced LOD. Without the split, the BVH build for the path tracer is unusable and
the render button — the whole point of the project — stops working.

## Validation is a linter, not a schema

Zod catches shape. The failures that actually occur in AI-authored documents are
semantic and referential:

- an `Opening` whose `wallId` names no existing wall
- a window taller than the wall it is cut into, or overhanging its end
- two openings on one wall that overlap
- a `Roof` whose footprint does not match the walls beneath it
- a `Placement` referencing an asset absent from the manifest

These are geometric and cross-referential checks over an already-parsed document.
They live in `packages/schema/src/lint/` and run on every write.
