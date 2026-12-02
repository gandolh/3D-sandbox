# Task 17: The live site loads the models and textures, and each scene loads only its own

**Depends on:** nothing. It comes before the porch (19) and the furnishing (21, 22) because without it the owner sees
none of their models or wood on the live site.

**Builder:** Opus (two deliverables: the build ships the assets, and the loader fetches per scene).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

The owner's asks of 2026-12-02 (a wooden porch, furnished interiors "like an interior designer") are judged on the live
site. Found while checking those asks: **the deployed site loads no models and no textures.**

- `apps/web/src/engine/AssetLoader.ts` fetches `/assets-src/index.json` and then `/assets-src/<file>` for each model,
  impostor atlas and material map, from the site root.
- Only the dev server answers those paths: the `solstice-assets-src` plugin in `apps/web/vite.config.ts` has
  `apply: "serve"`, so it builds the index from `assets/manifest.ts` and streams files out of `assets-src/` in dev only.
- The production build is served under `/solstice/` (vps-deploy's `stacks/solstice.ts`: `basePath: "/solstice"`,
  `distDir: "apps/web/dist"`, client only). Its fetch of `/assets-src/index.json` gets the estate's 404, `loadAssets`
  returns an empty set, and the live site draws every placement as the proxy chair from `proxyPlacementGeometry`
  (`packages/geometry/src/index.ts`) and every material as its flat `baseColor`.

So today the live Greenhollow has grey proxy chairs where the armchairs, coffee table, bench and garden set should be,
and untextured plaster, tile and grass. A furnished interior would be a room full of identical proxy chairs.

What the generator actually uses from the index: a placement's model (`assets.get`), a scatter asset's impostor atlas
(`impostor`; scatter without one draws instanced proxy shapes, never the model), and a material's maps.

## Decisions

All settled. None of them is open.

- **The web build ships what the bundled scenes use.** A build-only step (a second Vite plugin with `apply: "build"`,
  or a `writeBundle` hook) reads the manifest and the three bundled scenes and copies into `apps/web/dist/assets-src/`
  only: the model files of assets named by placements (the `.gltf`, its `.bin` and the textures it references); the
  impostor folder of scatter assets that have one (never the scatter model itself); the maps of materials the scenes
  name, only the roles the loader reads (colour, normal, ARM or roughness, metalness, AO), never displacement.
- **One index builder.** The code that turns manifest entries into `index.json` moves into one module used by both the
  dev middleware and the build, so the two cannot drift. The build writes `dist/assets-src/index.json`.
- **The loader fetches under the base.** `AssetLoader.ts` builds its URLs from `import.meta.env.BASE_URL`, so dev (base
  `/`) behaves as now and the live site reads `/solstice/assets-src/…`.
- **The loader fetches only what the open scene names.** Today `loadAssets` loads every model and map in the index
  for whichever scene is open, so each scene pays for all three, and tasks 19 to 22 add about twenty more assets. A
  model's three 2k maps take about 65 MB of GPU memory in the viewport (an estimate: three 2048² RGBA textures with
  mipmaps; the task measures the real figure). The loader takes the set of asset and material
  ids the document references (placements' assets, scatter assets, textured materials' `<source>/<slug>`), caches what
  it has loaded, and the Viewport asks again when an edit or a scene switch names something new. Asset sizes
  (`setAssetSizes`, used by the colliders and drop to floor) grow with it.
- **A clone without downloads still builds.** If an asset a scene names is not in `assets-src/`, the build leaves it out
  of the index, prints one warning listing what is missing, and the site falls back to proxies for it, as today.
- **A model over 25 MB is not shipped** (the trees are the case: `tree_small_02` is 110 MB of mesh and the scenes use
  only its 3.9 MB impostor); the build names it in the warning.
- **The live site ships 1k textures; the renders keep 2k.** The VPS gets no extra storage and every visitor downloads
  what ships, so the web build carries a 1k copy of each texture map (2k shipped as is would be about 100 MB for today's
  three scenes; 1k is about a quarter of that). Make the 1k copies at build time from the 2k downloads if the repo
  already has an image tool among its dependencies; otherwise add a 1k pass to the download scripts (Poly Haven and
  ambientCG both serve 1k files). Models ship as they are. The viewport and the path tracer in dev keep reading the
  2k files. Controller's call (owner may overrule): 1k on the live site, against shipping the 2k files.
- **The build prints the shipped size**, and the outcome compares it with the 2k estimate above.
- Record the decision and the size in [decisions-web.md](../../wiki/decisions-web.md), in a short "Assets on the live
  site" section.

## Files you OWN

- `apps/web/vite.config.ts`, a new shared index module (for example `assets/index-json.ts`),
  `apps/web/src/engine/AssetLoader.ts`, `apps/web/src/ui/Viewport.tsx` (when to ask the loader)
- a test for the index builder and the copy selection in `assets/test/`
- `corpus/` pages for this task: the outcome, `log.md`, [decisions-web.md](../../wiki/decisions-web.md)

## Files you must NOT touch

- the vps-deploy checkout (read it only), `assets/download-list.ts` and the download scripts, the scenes,
  `SandboxEngine.ts` beyond `setAssets`.

## Steps

1. Move the index builder into the shared module; the dev middleware uses it, unchanged in output (a test compares).
2. The build step and its selection test (a placement's model is copied; a scatter model is not, its impostor is; a
   displacement map is not; a missing asset is warned about and left out).
3. The loader's base-relative URLs and the per-scene set, with a test that opening Elmsgate does not fetch
   Greenhollow-only assets.
4. `npm run build:web` with `SOLSTICE_BASE=/solstice/`, then `npx vite preview` with that base: Greenhollow shows its
   real armchairs and textured plaster. Shots at 1280x800 (light) and 390x844 (dark) into
   `corpus/verify/2026-12-02-assets/`, and the shipped size in the outcome.

## Acceptance

- [ ] The index the dev server serves is unchanged (the compare test passes).
- [ ] The preview build under `/solstice/` loads the models and maps; no request goes to `/assets-src/` at the root.
- [ ] The build prints the shipped size and the outcome records it.
- [ ] Opening one scene fetches only the assets it names; `renderer.info.memory.textures` on Greenhollow is in the
      outcome, before and after.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout, from a checkout whose `assets-src/` is downloaded
  (`bash assets-src/download.sh`), since the build copies from it. The first deploy uploads the size the build printed.

## Owner decisions

- Not asked by the owner; found 2026-12-02 while checking the porch and interior asks, which cannot be seen on the live
  site without it. Shipping 1k textures to the live site is the controller's call.

## Outcome (2026-12-02)

Built as planned, with one ruling from the controller. The brief allowed a build-time resize only if the repo already
had an image tool, and it forbade touching the download scripts. The ruling: `sharp` 0.35.6 is an exact-pinned dev
dependency of `@solstice/web`, and the web build makes the 1k copies from the 2k downloads. The copies are cached in
`node_modules/.cache/solstice-1k`, keyed on the settings, the path, the size and the mtime, so a second build resizes
nothing (first build: 20 maps resized; every later one: 0 resized, 20 from the cache). A map that sharp cannot read ships
as it is and is named in a warning. If sharp itself cannot load, the build fails, so a checkout without `npm install`
never quietly ships every map at 2k. `assets/download-list.ts` and the download scripts are untouched.

- **Code.** `assets/index-json.ts`: `assetIndex` (the one index builder, used by the dev middleware and the build) and
  `assetsNamedBy(doc)`, the placements' models, the scatter assets and the textured materials, which both the build and
  the loader use. `assets/ship.ts`: `planShipment` (the selection) and `writeShipment` (copy, resize, cache,
  `index.json`). `apps/web/vite.config.ts`: `shipAssetsSrc`, `apply: "build"`, runs in `writeBundle` over the scenes in
  the bundle (module ids ending in `.scene.json`). `apps/web/src/engine/AssetLoader.ts`: the `AssetLoader` class.
  `apps/web/src/ui/Viewport.tsx` asks it again when the wanted set changes.
- **The 1k maps** are 1024 px on the long side: JPEG quality 90, 4:4:4 chroma (normal and ARM maps are data), mozjpeg;
  PNG at level 9. They are renamed the way the libraries name their own 1k files (`_2k` becomes `_1k`, `_2K-JPG` becomes
  `_1K-JPG`).
- **Shipped size**, printed by the build: **41.8 MB** (43,914,524 bytes, 56 files). Models 30.9 MB, impostors 3.8 MB,
  maps 7.1 MB at 1k from 65.5 MB at 2k, and a 2.6 kB index. Shipping the 2k maps as they are would have been 100.2 MB, as
  the brief estimated. The 1k maps are a ninth of the 2k files, not a quarter, because the libraries' 2k JPEGs are close
  to quality 100. `ambientcg/PavingStones137` (Greenhollow's brick paving) is not downloaded on this machine. The build
  names it in its warning and leaves it out, so the shots show that paving in its flat colour, and the size rises after
  `bash assets-src/download.sh`.
- **The models are three quarters of the shipment, and their textures are never drawn.** About 29 MB of the 30.9 MB is
  the glTF files' own 2k textures. `prepareAsset` keeps only geometry, and a placement draws in the terrain material, so
  the armchair in the shot wears the lawn's grass. The brief said models ship as they are, so they do. Filed as
  [a todo](../../todos/placements-draw-in-the-terrain-material.md), since it decides how tasks 21 and 22 look.
- **Per scene.** In the dev app on Greenhollow, before (`a01956c`): 98 asset requests and 272.6 MB, every model and map in
  the index, the 93 MB tree mesh included. After: 46 requests, 88.8 MB. On the `/solstice/` preview: 46 requests,
  27.6 MB, every one under `/solstice/assets-src/` and none to `/assets-src/` at the root. Each response's type and size
  were checked against `dist/`, because `vite preview` answers a missing file with `index.html`. Switching to Elmsgate
  then fetched only `planter_box_01` and `planter_box_03` (10 files). A unit test opens Elmsgate against an index of all
  three scenes and finds no fetch that only Greenhollow names; it fails when the loader loads the whole index.
- **`renderer.info.memory.textures` on Greenhollow:** 17 before (dev, `a01956c`) and 17 after (dev, and the `/solstice/`
  preview); 20 after switching to Elmsgate. The brief's figure of about 65 MB of GPU memory per model does not hold: the
  GPU only ever received textures that something draws, and the glTF textures were never among them. What changed is
  the download and the decoded images. The renderer was read through three's `__THREE_DEVTOOLS__` hook from the browser,
  with no change to the app.
- **The dev index is unchanged.** The test holds the old builder and compares byte for byte, and the served
  `index.json` was `cmp`-identical before and after (3,993 bytes).
- **Shots** in [verify/2026-12-02-assets](../../verify/2026-12-02-assets/), from the `/solstice/` preview with the sun
  at 12:30. "Approach" shows textured plaster, lawn and roof tiles, the bench, and the tree impostors. "Hearth, no roofs"
  is the garden three-quarter shot, two Shift+wheel steps nearer, looking down 11°: the real garden table set, an
  armchair and the coffee table through the garden door. At 390x844 dark the viewport is 0 px wide (status.md, Open), so
  that shot shows only the chrome; its status line reads "4 model(s) loaded".
- **Not exercised in the browser:** an edit that names a new asset (unit tests only). The shots and the preview capture
  were taken on `965ab1b`; `647a711` changes only the build's error paths.
- **Tests:** `assets/test/index-json.test.ts`, `assets/test/ship.test.ts` (selection, 1k names, the cache, the
  unreadable-map fallback, a bare clone, and a cross-check that every asset the bundled scenes name either ships or is
  named), and `apps/web/test/asset-loader.test.ts` (rewritten for the new loader). `npm run check` exits 0 (979 tests).
- **Where the decision is recorded.** In [assets.md](../../wiki/assets.md), "Assets on the live site", in full, and in a
  short section of the same name in [decisions-web.md](../../wiki/decisions-web.md). That page was at 198 of the corpus
  lint's 200 body lines, so the full write-up did not fit; its three-line intro was joined into one line to make room
  for the short section.
