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
