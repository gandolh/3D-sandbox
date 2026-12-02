# Task 24: Placed models keep their own materials, and their textures ship at 1k

**Depends on:** 17 (the build ships the models and makes 1k copies). Run it before 21 and 22, which furnish
Greenhollow with placed models.

**Builder:** Opus (a change to how the geometry package hands a model's materials to the scene, in both the viewport
and the path tracer).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-02 by the controller from the todo task 17 filed,
[placements-draw-in-the-terrain-material.md](../../todos/placements-draw-in-the-terrain-material.md).

## Context

Every placed model (the armchair, the coffee table, the garden set) is drawn in the lawn's grass, in dev and, since
task 17, on the live site (`corpus/verify/2026-12-02-assets/greenhollow-1280-light-hearth-no-roofs.png`):

- `prepareAsset` in [assets.ts](../../../packages/geometry/src/assets.ts) walks the glTF's meshes, bakes each one's world
  matrix and merges them all into one `BufferGeometry` (`mergeGeometries`: position, normal, uv), dropping every
  material. `AssetGeometry` is `{ geometry, triangles, size }`.
- `generateScene` in [index.ts](../../../packages/geometry/src/index.ts) (the placements loop) clones that geometry,
  scales, turns and moves it, and calls `attach(…, doc.site.terrain.material, "placement:<id>", { project: false })`.
  `attach` resolves a document material id through `resolveMaterial(materials, id)`; a glTF material is not a document
  material, so there is nothing else to pass today.
- Task 17's build ships each placed model as it is, its glTF textures included: about 29 MB of the 41.8 MB the live site
  downloads, decoded and never drawn.

## Decisions

All settled. None of them is open.

- **A model keeps its glTF materials, per part.** `prepareAsset` merges the meshes that share a material (by the
  material object) and returns `parts: { geometry, material }[]` in place of the single `geometry`; `size` and
  `triangles` describe the whole model as today (the bounding box over every part, the same centring and floor offset,
  applied to every part). Rejected: a `material` field on a placement, because one material per model cannot draw a sofa
  with fabric and wooden legs, and every model would need a hand-picked material.
- **The scene draws each part with its own material.** The placements loop attaches one mesh per part (named
  `placement:<id>:<n>`), each with the glTF material, keeping `castShadow` and `receiveShadow` and the tier stats. A
  model with no parts (the proxy) keeps today's proxy with the terrain material. The glTF material goes in as it is (a
  `MeshStandardMaterial` from three's GLTFLoader), so the path tracer, which reads standard materials and their maps,
  draws it without a change; check that, and say so in the outcome.
- **Materials are shared, not cloned, per model:** two placements of one model use the same material objects;
  `dispose()` of a generated scene leaves the asset's materials alone (the asset cache owns them), as it leaves its
  geometry.
- **The shipped glTF textures are 1k.** Task 17's build step resizes each placed model's referenced images to at most
  1024 px on the long side, into the shipped copy only, under the same file names (the `.gltf` keeps its URIs), with
  the same sharp cache. Dev keeps reading the 2k files. The build prints the new shipped size; the outcome compares it
  with task 17's 41.8 MB.
- **Colliders and drop to floor keep working:** they read `size` and the asset's geometry today; give them the parts'
  union (or keep a merged geometry beside the parts for them, if that is simpler), and keep their tests green.
- **The todo** moves to `status: promoted` with a link to this brief.

## Files you OWN

- `packages/geometry/src/assets.ts`, `packages/geometry/src/index.ts` (the placements loop and `dispose`), their tests
- `apps/web/src/engine/AssetLoader.ts` (only where it builds or caches `AssetGeometry`), `apps/web/src/engine/SandboxEngine.ts`
  (only `setAssets` and asset sizes), `packages/physics` only if its collider code reads the merged geometry
- `assets/ship.ts` and its test (the 1k pass for glTF images)
- `corpus/`: the outcome, `log.md`, [assets.md](../../wiki/assets.md), the todo's status

## Files you must NOT touch

- The scenes and their files, `packages/schema`, the plan view, the download scripts and `assets/download-list.ts`.

## Steps

1. Before shot: Greenhollow's hearth from above (the "Garden three-quarter" shot with No roofs) at 1280x800 light, on
   the dev server.
2. `prepareAsset` returns parts; a test with a two-material glTF (built in the test from two meshes) gives two parts
   with their materials, the same `size` as before, and the same centring.
3. The placements loop and `dispose`; a test that a placement makes one mesh per part with the part's material, and
   that the proxy is unchanged.
4. The 1k pass for the shipped glTF images, with a test on the selection (only images a shipped `.gltf` references).
5. After shots: the same view in dev, and on `vite preview` under `/solstice/` (task 17's recipe), into
   `corpus/verify/2026-12-02-model-materials/`.

## Acceptance

- [ ] The armchair, the coffee table and the garden set draw in their own materials in dev and on the `/solstice/`
      preview; nothing placed wears the lawn.
- [ ] Two placements of one model share its materials; disposing a scene leaves the asset's materials and geometry alive.
- [ ] Colliders and drop to floor behave as before (their tests pass).
- [ ] The build prints the shipped size, smaller than 41.8 MB by the glTF textures' 1k saving; the outcome records it.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout (with `assets-src/` downloaded, as task 17 says).

## Owner decisions

- None asked: furniture drawn in grass is a fault. Keeping the glTF's materials per part (over a material per
  placement) and shipping their textures at 1k are the controller's calls, 2026-12-02.

## Outcome (2026-12-02)

Built as planned. The code asked for three things the brief did not name: a group per placement, clearing vertex
colours, and a format rule for the 1k pass. Each is below.

- **Code.** `prepareAsset` (`packages/geometry/src/assets.ts`) merges a model's meshes by material object and returns
  `parts: { geometry, material }[]` (`AssetPart`). `size` and `triangles` cover the whole model, and every part gets the
  same centring and floor offset. No merged geometry stays beside the parts: colliders and drop to floor read only
  `size`, which the loader passes on as before. The placements loop in `generateScene`
  (`packages/geometry/src/index.ts`) adds a group named `placement:<id>` with one mesh per part under it, named
  `placement:<id>:<n>`, in the part's material, casting and receiving shadows, each counted in the subject's stats. Two
  placements of one model use the same material objects. `dispose()` frees the per-placement geometry clones and never
  the asset's geometry or materials. A model that has not loaded keeps the proxy chair in the terrain material.
  `AssetLoader`, `SandboxEngine` and `packages/physics` needed no change.
- **The group.** `SandboxEngine.findMesh` finds the selected object by a name that ends in `:<id>`, and `pick` reads the
  id from the name's second field. A group named `placement:<id>` keeps both working without an engine change. In dev,
  a click on the garden set selected `table-garden` and drew the selection box round the table and both chairs. The
  gizmo attaches to the group at the world origin, as it attached to the one mesh before (a placement's geometry is
  baked in world space), so a drag moves every part. I did not try that drag in the browser.
- **Vertex colours.** GLTFLoader turns on `vertexColors` for a material whose primitive has `COLOR_0`. The coffee
  table's `COLOR_0` and `COLOR_1` are black at every vertex (RGB 0, alpha 0 or 1), a Blender mask, so the table would
  draw black. The parts carry position, normal and uv only, as the merged geometry did, and `prepareAsset` turns
  `vertexColors` off on each part's material. It is the one property of a glTF material it changes.
- **The 1k pass.** `planShipment` (`assets/ship.ts`) lists the JPEG and PNG images a shipped `.gltf` references as
  `textures`, apart from `files`. `writeShipment` puts them through the maps' resizer and cache and writes each under
  its own name, so the `.gltf` keeps its URIs, and counts their bytes with the models. An image in another format (KTX2,
  WebP) ships as it is, and so does one the resize cannot read, named in the build's existing warning. Dev still serves
  the 2k files, and the originals in `assets-src/` kept their sizes and mtimes.
- **Shipped size**, printed by the build: **18.1 MB**, from 41.8 MB. Models fell from 30.9 MB to 7.2 MB; impostors
  (3.8 MB) and maps (7.1 MB) did not change. The 21 glTF textures went from 30,698,836 bytes at 2k to 5,849,796 at 1k,
  every one 1024x1024, and that saving of 24,849,040 bytes is the whole drop: `du -sb dist/assets-src` read 19,065,484
  against task 17's 43,914,524, 56 files both times. `ambientcg/PavingStones137` is still not downloaded here.
- **Shots** in [verify/2026-12-02-model-materials](../../verify/2026-12-02-model-materials/): the garden three-quarter
  shot with No roofs, two Shift+wheel steps nearer and looking down 11°, sun at 12:30, 1280x800 light. Before (dev), the
  armchairs, coffee table and garden set wear the lawn's grass. After, on the dev server and on the `/solstice/`
  preview, the armchairs are grey fabric on dark legs, the coffee table is turquoise with wooden trim (its own diffuse
  map is turquoise), and the garden set has wooden slats on black frames. The two after shots look the same at this
  distance. The bench and Elmsgate's planters are in no shot.
- **GPU textures.** `renderer.info.memory.textures` on Greenhollow read 24 before and 39 after, in dev and on the
  preview: three for each of the armchair, coffee table and bench, six for the garden set. The preview's 46 asset
  requests came to 16.3 MB, from 27.6 MB, none of them at the root.
- **The path tracer.** I could not see a path-traced render: they don't finish on software GL. What I read in
  three-gpu-pathtracer 0.0.24: `PathTracingSceneGenerator` collects each mesh's material and every texture on it, and
  `MaterialsTexture.updateFrom` reads `color`, `map`, `metalness`, `metalnessMap`, `roughness`, `roughnessMap`,
  `normalMap`, `normalScale`, `emissive`, `side` and `vertexColors` by name. A GLTFLoader `MeshStandardMaterial` takes
  the same path as the documents' own `MeshStandardMaterial`s, and its textures go into the tracer's 1024² texture
  array. The tracer fills a missing `color` attribute with white and computes missing tangents.
  `apps/web/test/placed-model-materials.test.ts` parses a binary glTF with GLTFLoader, prepares it, generates Villa
  Carpathia with it and runs the tracer's scene generator, which returns both part materials and their maps. Left open:
  GLTFLoader flips `normalScale.y` on meshes without tangents, for the viewport's derivative tangents, while the tracer
  computes its own. Whether the normal maps' green channel reads the right way round in a render needs a GPU.
- **Tests.** `packages/geometry/test/assets.test.ts`: one part per material with its material, size and centring as the
  merged geometry gave them, no vertex colours, a mesh with several materials split by its groups, a glTF with no mesh;
  one mesh per part under the group, shared materials, the stats, `dispose()` leaving the asset alone, the proxy as
  before. `apps/web/test/placed-model-materials.test.ts`: GLTFLoader to the tracer's generator. `assets/test/ship.test.ts`:
  the selection, a texture written at 1k under its own name, counted with the models and cached, and one the resize
  cannot read. The collider and drop-to-rest tests in `packages/physics/test` and `apps/web/test/physics-cache.test.ts`
  pass unchanged. `npm run check` exits 0 (994 tests).
- **Commits.** Steps 2 and 3 share one commit (`3083060`), because the new `parts` type and its only reader don't
  compile apart. Then `be56929` (the 1k pass) and `43d6c68` (the shots).
