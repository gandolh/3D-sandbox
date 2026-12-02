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
