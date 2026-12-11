---
summary: Where scene assets come from, what the CC0 libraries actually cover, how invented slugs are now caught, the vegetation weight that makes photoreal trees unusable without decimation, and what the live site ships and loads per scene, with its maps and the placed models' textures at 1k, and how a placed model keeps its own materials (2026-12-02).
updated: 2026-12-03
---

# Assets

All assets are **CC0**. Raw downloads are committed; anything large is gitignored
(`assets-src/**/*_4k.*`), so the 1k and 2k variants live in git and 4k does not.

## Sources, with real inventory

| Source | Licence | Inventory (checked 2026-09-11) | Use |
|---|---|---|---|
| [Poly Haven](https://polyhaven.com) | CC0 site-wide | 995 HDRIs · 859 textures · 521 models, **native glTF at 1k/2k/4k** | The anchor — the only source serving glTF directly |
| [ambientCG](https://ambientcg.com) | CC0 site-wide | ~2 890 assets, ~2 009 PBR materials, ~425 HDRIs | Material depth Poly Haven lacks |
| [cgbookcase](https://cgbookcase.com) | CC0 | Small, hand-authored | Architectural surfaces |
| [Sketchfab](https://sketchfab.com) / [BlendSwap](https://blendswap.com) | **per-asset** | Large, mixed CC0 / CC-BY | Gap-filling only — check every licence |

## Why solar time works so well here

Of Poly Haven's 995 HDRIs: **703 outdoor, 820 natural-light, 331
morning-afternoon, 223 sunrise-sunset, 206 midday, 299 pure skies.** That is dense
enough to *match an HDRI to a time of day* rather than tint a procedural sky, which
is what makes [solar time](./glossary.md) a real lighting change instead of a
colour shift.

## Getting the files

`npm run assets` regenerates, from the scenes themselves:

- `assets-src/DOWNLOADS.md` — the table of what is referenced, by what
- `assets-src/download.sh` — a runnable script that fetches it all into place
- `assets/verified.json` — the committed offline guard

It exits non-zero on a slug that does not resolve, so adding an asset to a scene
and running it is the verification step. Resolution is **2k**: 4k and 8k are
gitignored, and 2k is what a 1920 × 1080 render can resolve.

## The weight of photoreal vegetation

Measured 2026-09-11 against the 2k glTF, which is the resolution this project
commits:

| Asset | Mesh (`.bin`) | Textures | Total |
|---|---|---|---|
| `pine_tree_01` | **904.9 MB** | 31.7 MB | 936.7 MB |
| `fir_tree_01` | 456.3 MB | 30.3 MB | 486.6 MB |
| `tree_small_02` | 90.7 MB | 19.3 MB | 110.0 MB |
| `ArmChair_01` | 0.1 MB | 2.5 MB | 2.7 MB |
| everything else | — | — | under 11 MB each |

Three trees are **1,533 MB**; every other asset is under 11 MB. The current
totals are in `assets-src/DOWNLOADS.md`, which `npm run assets` regenerates —
this page once carried them too, and they went stale within a fortnight.

This contradicts the sizing behind the two-tier decision, which says "a photoreal
tree is 50–200k triangles". It is out by roughly two orders of magnitude — 905 MB
of buffer is tens of millions of vertices, every needle modelled. The *decision*
is more right than it knew; the *number* in it was wrong.

**Instancing does not rescue this.** A 905 MB mesh is 905 MB whether it appears
once or 284 times: it still has to reach the GPU, and a BVH still has to be built
over it. Tiering saves draw calls and authoring effort, not bytes.

So `npm run assets` splits its output. `download.sh` fetches what is usable
as-is; `download-heavy.sh` fetches the trees separately and is explicitly
a **bake source**, not something to commit.

### Baking an impostor

`node assets/bake/serve.ts`, then open
`http://localhost:5199/impostor.html?asset=<source>/<slug>/<file>.gltf&angles=16&cell=512`
in a **headed, GPU-backed** browser — see
[running-on-a-gpu.md](running-on-a-gpu.md); headless falls back to SwiftShader
and the bake takes hours. The page renders a ring of orthographic views and
POSTs the atlas back, which the server writes to
`assets-src/<source>/<slug>/impostor/`.

That directory **is** committed. `tree_small_02` goes from a 110 MB download of
2,062,487 triangles to a 3.9 MB atlas, and from 2 M triangles per instance to
four.

## The vegetation gap — a live constraint, not a nice-to-have

**Poly Haven has 20 tree models, and most are wrong for a temperate European
site.** The catalogue skews arid and southern-African: `quiver_tree_01`,
`quiver_tree_02`, `searsia_burchellii`, `searsia_lucida`, `othonna_cerarioides`,
`jacaranda_tree`, `island_tree_01..03`. What is usable for a Romanian plot is
roughly three models — `pine_tree_01`, `fir_tree_01`, `tree_small_02` — plus
saplings (`fir_sapling`, `pine_sapling_medium`, `pine_sapling_small`) and stumps.

Two consequences:

1. **A forest is 3–5 species, varied by scale and rotation**, not 20. This is
   already how `ScatterField` works (`scaleRange`, `seed`), and it is now the
   reason, not a convenience.
2. **Invented slugs are a real failure mode, and hand-verification does not
   stop it.** Three tree ids in `villa-carpathia`'s first draft did not exist
   (`birch_tree_02`, `oak_tree_01`). This note was then written — and *eight more*
   were invented in Greenhollow one change later (`apple_tree_01`, `rose_bush_01`,
   `Fountain_01` and five others). A written rule nobody can run is a note.

   It is now enforced, in two layers, and both are armed at all times:

   - **`assets/verified.json`** — committed, generated by `npm run assets`,
     listing slugs confirmed to exist at their source. Checked **offline** by
     `npm run scenes`, so a fresh clone and CI both catch an invented slug with
     nothing downloaded.
   - **`assets-src/`** — what is actually downloaded, scanned by
     `assets/manifest.ts`. Its ids are added to the verified ones, so a local
     asset that predates a regeneration still resolves.

   There is deliberately **no state in which the rule is off**. An arming
   condition that can evaluate to "disabled" is how this failed the first time.

   The rule asks *does this slug exist*, not *is it on this machine*. Presence
   was briefly the stricter standard, and it was incoherent: not downloading the
   heavy assets is the designed state, so every build failed. A missing **file**
   is the generator's problem and it falls back to a proxy; a missing **asset**
   is the author's, and that is what is caught here.

Furniture is thin for the same reason: 85 models, skewed vintage and industrial
(a gothic armchair, a barber's chair, barrels). Materials and lighting are solved;
**models are not**.

### What Greenhollow substitutes, and why

Verified against the live API on 2026-09-11. Poly Haven has **no fruit trees, no
roses, no fountain and no vegetable bed**.

| Wanted | Used | Reasoning |
|---|---|---|
| apple / pear / plum | `tree_small_02` | There are no fruit trees. Row spacing is what makes an orchard read as one, not species. |
| roses | `shrub_01`–`shrub_04` | Temperate, from `verdant_trail`. Reads as a clipped flowering border at the distance the alley is seen from. |
| vegetable beds | `planter_box_01`–`03` | Closer to a kitchen garden than anything else in the catalogue. |
| garden bench | `painted_wooden_bench` | Exists, and is the right thing. |
| fountain | *dropped* | None exists. The pond reads better alone than with a proxy box in the middle of it. |
| prispă oak posts, beam, braces | ambientCG `Wood049` | Dark oak, `wood-oak-dark`; listed by the API on 2026-12-02. |
| prispă boards and deck | `brown_planks_09` | Raw planks tagged deck, one set of maps for `porch-boards` and `porch-deck` (2026-12-02). Its planks run across the image, so both materials take `textureRotation: 90` (2026-12-03): the boards stand upright and the deck's planks run along the porch. |
| sobă, laviță, blidar, chairs, nightstand, day bed, desk | `scandinavian_masonry_heater`, `painted_wooden_sofa`, `painted_wooden_cabinet_02`, `painted_wooden_chair_02`, `painted_wooden_nightstand`, `vintage_day_bed`, `small_wooden_table_01` | No tiled stove exists CC0 site-wide; the round masonry heater reads closest. Poly Haven's painted and carved farmhouse pieces stand in for Romanian painted furniture (2026-12-03). The small table stands 0.533 m high, so as a desk it is scaled 1.43. |
| plates on the dresser and the wall, a picture over the bed | `carved_wooden_plate`, upright; `hanging_picture_frame_02` | The plate is modelled flat; `rotationX` 90 stands it up: three on the first shelf of the living room's dresser, against its back, and two hung over the day bed. The frame hangs over Bedroom 1's headboard (2026-12-11), its painting on +z; its glass draws clear since 2026-12-08 ([decisions-interiors.md](decisions-interiors.md)). |
| scoarță (woven rug) | ambientCG `Fabric085` | `floral_jacquard` read as a flat charcoal sheet at room scale, and a mapped material ignores `baseColor` (2026-12-03). |
| fitted kitchen and bathroom, beds, wardrobes, floors, bedroom rugs | fixtures; `oak_wood_planks`; `brown_floor_tiles`, `floor_tiles_08`; ambientCG `Carpet016` | No units exist CC0 ([decisions-interiors.md](decisions-interiors.md)). The oak's boards run across its image, so `oak-planks` takes 90. The bathroom's beige 30 cm squares are drawn at 15 cm (2026-12-03). |

## Assets on the live site

Since 2026-12-02. Before then only the dev server answered `/assets-src/`, so the live site drew every placement as the
proxy chair and every material in its flat `baseColor`.

**The build ships what the bundled scenes use.** `shipAssetsSrc` in `apps/web/vite.config.ts` (`apply: "build"`, in
`writeBundle`) reads the scenes in the bundle (module ids ending in `.scene.json`, so whatever `src/scenes.ts` imports)
and the manifest. `assets/ship.ts` (`planShipment`, `writeShipment`) then writes `dist/assets-src/`:

- each placement's glTF and its buffers as they are, and the JPEG and PNG images it names at 1k under their own names;
- each scatter asset's impostor, never its model, and nothing for a scatter asset with no baked impostor;
- the map files the loader reads (colour, normal, ARM or roughness, metalness, AO, never displacement) of every textured
  material a scene defines.

`assetIndex` in `assets/index-json.ts` is the one index builder: the dev middleware serves it, and the build writes it to
`dist/assets-src/index.json`. An asset a scene names but this checkout lacks (not downloaded, or a glTF naming a file
that is not there) and a model over 25 MB are left out and named in one warning, and the site draws a proxy or the flat
colour for them. A clone with nothing downloaded still builds.

**1k maps live, 2k in dev and in renders.** The controller ruled on 2026-12-02; the owner may overrule. The brief
allowed a resize at build time only with an image tool the repo already had, and it forbade touching the download
scripts. `sharp` 0.35.6, an exact-pinned dev dependency of `@solstice/web`, makes each map 1024 px on its long side at
build time: JPEG quality 90 with 4:4:4 chroma (normal and ARM maps are data) and mozjpeg, PNG at level 9. Each copy is
renamed the way the libraries name their own 1k files (`_2k` becomes `_1k`). The copies are cached in
`node_modules/.cache/solstice-1k`, keyed on the settings, the path, the size and the mtime, so a second build resizes
nothing. A map sharp cannot read ships as it is and is named in a warning. If sharp itself fails to load, the build
fails. Since 2026-12-02 (task 24) the same resizer and cache make the JPEG and PNG images a shipped `.gltf` names 1k,
under their own names, so the `.gltf` keeps its URIs; an image in another format ships as it is. The dev server still
serves the 2k files, which the viewport and the path tracer read in dev.

**The size.** On 2026-12-02 the build shipped **41.8 MB**: models 30.9 MB, impostors 3.8 MB, and maps 7.1 MB at 1k from
65.5 MB at 2k. Shipping the 2k maps as they are would have made 100.2 MB. `ambientcg/PavingStones137` was not
downloaded on that machine, so it is not in these figures. The 1k maps are a ninth of the 2k files, because the
libraries' 2k JPEGs are close to quality 100. About 29 MB of the models' share was their own glTF textures, which
nothing drew then. With those at 1k (task 24) the build ships **18.1 MB**: models 7.2 MB, the 21 glTF textures 5.6 MB
from 29.3 MB at 2k.

**A placed model draws in its own materials** (task 24). `prepareAsset` merges a glTF's meshes by material object into
`parts: { geometry, material }[]`, each material the `MeshStandardMaterial` GLTFLoader made; `size` covers all parts. A
placement is a group named `placement:<id>` holding one mesh per part, `placement:<id>:<n>`; selection finds the group.
All placements of a model share its materials, and the loader's cache owns them, so `dispose()` of a scene leaves them,
and code must not change a placed mesh's material in place. Parts carry position, normal and uv, so `prepareAsset`
turns `vertexColors` off (Poly Haven's `CoffeeTable_01` has a black `COLOR_0`). The path tracer reads these materials
as it reads the documents' own. Each model adds its textures to the GPU: three per material, 24 to 39 on Greenhollow.

**Each scene loads its own.** `AssetLoader` (`apps/web/src/engine/AssetLoader.ts`) builds its URLs from
`import.meta.env.BASE_URL`, so the live site reads `/solstice/assets-src/…`. It loads only what `assetsNamedBy(doc)`
lists: the placements' models, the scatter assets' impostors and the textured materials. It keeps what it has loaded and
fetches each asset once. The Viewport asks again when the wanted set changes (a scene switch, or an edit that names a
new asset). It drops an answer a newer request has overtaken, and it gives the engine a new library and new sizes only
when something was added. Measured on Greenhollow: in the dev app, 98 asset requests and 272.6 MB before, 46 requests
and 88.8 MB after; on the `/solstice/` preview, 46 requests and 27.6 MB (16.3 MB once the glTF textures were 1k).
`renderer.info.memory.textures` read 17 before and after: the GPU only ever got the textures something draws.

**Adding an asset.** Name it in a bundled scene and download it (`npm run assets`, then `bash assets-src/download.sh`);
the manifest scans the disk, so nothing else registers it. A new document field that names an asset id directly, as a
placement's `asset` does, must also go into `assetsNamedBy`, or it neither ships nor loads. A field that names a
material id is already covered, because every textured material in `doc.materials` is loaded and shipped.
