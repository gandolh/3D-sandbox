# Solstice

A browser editor and path-traced renderer for one house and its plot, for anyone who wants to see a design under the sun it would really get, on a real date at a real place.

<p align="center">
  <img src="docs/images/sun-path.gif" width="100%" alt="Solstice showing the Greenhollow smallholding from above while the solar clock runs from 07:30 to 19:30: shadows of the house, pergola and hedges swing round the plot as the timeline's playhead moves across the day">
</p>

**Status:** Personal project in active development. The latest work, from 2026-12-02 to 2026-12-04, gave the viewport a first-person camera that flies or walks, a View menu with No roofs and Blueprint, and rooms with floor finishes and fitted fixtures, then furnished Greenhollow's six rooms ([status](corpus/wiki/status.md)). A deploy puts the editor alone on the owner's server under `/solstice/`, with Save downloading the file instead. The status page marks the work since 2026-11-26 as going out with the next deploy, and the project wiki records none that ran, so run it locally. The images show `main` on 2026-12-07. The editor works in any WebGL2 browser. The path tracer needs a real GPU, and a headless browser under WSL2 falls back to software and cannot finish a render.

## What it does

- Opens a house and its plot in a WebGL2 viewport. You fly through it (drag to look, WASD, Space and Ctrl for up and down) or press G to walk, stopped by walls and going through doors. You select and edit walls, their openings, placements and fitted fixtures, and drop furniture onto the floor below it. The View menu hides the roofs to look into the rooms. Three scenes come bundled: a furnished smallholding, a two-storey town house and a test fixture.
- Builds rooms from the document: a floor finish per room, and fitted fixtures in ten kinds, from kitchen units to a WC, drawn from their sizes, with colliders and lint.
- Puts the sun where it would be for the scene's latitude, longitude, date and time, and plays a keyframed sun-path study across the day on a timeline.
- Path-traces a named shot, or the whole shot list unattended, at each shot's own camera, clock and resolution, and saves the stills to your machine.
- Draws a house in the plan view: walls with snapping and typed lengths and bearings, doors and windows placed on a wall, rooms and floors filled from closed walls, with undo and redo. New house starts an empty level on a scene's site and saves it through the API.
- Draws a measured floor plan as SVG from the same document, with room names, areas and door swings.
- Lints every scene for mistakes a schema cannot catch, such as a window on a wall that does not exist or two openings that overlap.

The bundled scenes are TypeScript modules in the repo, written by a person working with an AI assistant, and they compile to JSON documents the linter checks. A house drawn in the browser is saved as the same JSON. Either way a design is a text file you can diff and review, which a SketchUp or Blender file is not. It has no LLM inside, no roof tool in the plan view, and it renders stills, never an animated sequence.

## Screenshots

New house, then the Wall tool with typed lengths and bearings, a door, two windows and a room, then Save:

<img src="docs/images/draw-house.gif" width="100%" alt="Solstice drawing a new house in the plan view: the New house dialog titled Sample Cottage, four walls typed as 8, 6, 8 and 6 metres at bearings 90, 180, 270 and 0, a door on the south wall, windows on the north and east walls, a click inside that names a Living room of 44.7 square metres, and the footer saying Saved">

| A wall selected: its size, bearing and windows, editable in the inspector | The plan sheet, drawn from the same document |
|---|---|
| ![Greenhollow's garden side at 10:15 in the real-time viewport: a plastered house with a tiled roof, window openings and a table with chairs on the porch. Wall W-02 is selected in the scene tree, and the inspector lists its length, height, thickness and bearing and the offset, width, height and sill of its three windows](docs/images/wall-inspector.webp) | ![Greenhollow's ground-floor plan at 1:100: living room, kitchen, two bedrooms, bathroom and hall, each with its area, plus door swings, mitred wall corners, overall dimensions of 11300 by 12300 mm, a scale bar and a north arrow](docs/images/plan.webp) |

Greenhollow's living room at 12:30 with the roofs hidden, at eye height: the masonry stove, a painted sofa, a low table and a rocking chair on a brick-red rug, and the dining table with its chairs on the oak floor:

<img src="docs/images/living-room.webp" width="100%" alt="The real-time viewport inside Greenhollow's living room under the noon sun, roofs hidden: a dark cylindrical stove on the left, a grey upholstered sofa, a wooden coffee table and a rocking chair on a red rug, and on the right a dining table with a checked cloth and four ladder-back chairs, all on oak planks, with windows looking out to the garden and the neighbours' houses">

## How it works

`scenes/src/*.ts` emit `scenes/*.scene.json`, and that JSON is the only source of truth. `@solstice/schema` parses a document with Zod and lints it. `geometry` turns it into three.js meshes on the CPU, `solar` works out the sun and sky, `physics` derives colliders, `drawing` renders the plan and `animation` evaluates the timeline. `apps/web` puts them together in a WebGL2 viewport, with React and Base UI for the panels and `three-gpu-pathtracer` for final stills. `apps/api` is an optional Fastify server that validates edits and writes them back to the JSON files. `apps/cli` lints a scene file and draws its plan without the browser. More in [docs/architecture.md](docs/architecture.md).

## Run it locally

Requires Node 26 and npm 11.21.3 or later; `.nvmrc` names Node 26.15.0, which comes with that npm. The build scripts rely on Node's built-in TypeScript stripping, and `.npmrc` makes npm refuse older versions.

```bash
npm ci               # the exact versions in package-lock.json
npm run build        # required: the packages resolve through their dist/
npm run dev          # the editor on http://localhost:5173
npm run check        # lint, format, typechecks, conventions, tests, builds, corpus lint
```

Then open <http://localhost:5173>. Greenhollow opens first, in the dark theme. Until you fetch the CC0 models and textures with `bash assets-src/download.sh`, materials show as flat colours and models as proxy shapes.

Editing a scene, the optional API, assets, GPU flags and env vars: [docs/getting-started.md](docs/getting-started.md).

## Lint a scene and draw its plan

Any scene file can be checked without the app, including one drawn in the browser, which has no builder for `npm run scenes` to check:

```bash
npm run solstice -- lint scenes/greenhollow.scene.json
npm run solstice -- plan scenes/greenhollow.scene.json --out /tmp/greenhollow.svg
```

`lint` uses the options `npm run scenes` uses, real-asset list included, so both report the same findings; `--json` prints them as JSON. `plan` draws a level's floor plan as SVG, the first level unless `--level <id>` names another, and refuses a scene with lint errors. Exit codes: 0 no errors (warnings allowed), 1 lint errors or no plan drawn, 2 the file can't be read or isn't JSON, or a usage mistake. Add `-s` (`npm run -s solstice -- ...`) when you read stdout, so npm's header stays out of the JSON or the SVG. An agent's loop is: edit the JSON, `lint`, `plan`, look at the SVG.

## Project layout

| Path | What lives there |
|---|---|
| `packages/schema` | The scene document types, Zod parsing, the linter and shared derived values |
| `packages/geometry` | Document to three.js meshes, CPU only, no WebGL |
| `packages/solar` | Site and clock to sun position, sky and light |
| `packages/physics` | Colliders derived from the document, and drop-to-rest |
| `packages/drawing` | Document to an SVG floor plan, with no GPU or DOM |
| `packages/animation` | Timeline tracks, evaluated headlessly |
| `packages/scene-tools` | A scene file read, linted with the build's options, and its plan drawn; used by the scene build and the CLI |
| `apps/web` | The editor and renderer: Vite, React, Base UI and three.js |
| `apps/api` | Optional Fastify API; scene files are the truth, SQLite only indexes them |
| `apps/cli` | `npm run solstice --`: `lint` and `plan` for a scene file |
| `scenes` | The three scenes: TypeScript sources and the generated `.scene.json` |
| `assets` | Asset manifest, download-list generator and the impostor bake harness |
| `assets-src` | Download scripts and list; the downloads themselves are gitignored |
| `scripts` | The ESLint half of `check:fast`, and `conventions.json`: the folders the convention checks cover and their exceptions |
| `vendor/house-style` | A generated copy of the shared lint, format and structure rules; `npm run house-style:sync` refreshes it |
| `corpus` | The project wiki: decisions, status and the log of how it was built |

## Docs

- [docs/](docs/README.md): setup, architecture and the images used here
- [Project wiki](corpus/index.md): start with [overview.md](corpus/wiki/overview.md), and read [decisions.md](corpus/wiki/decisions.md) before changing anything structural

## License

No license yet; all rights reserved. The models and textures the scenes use are CC0, from Poly Haven and ambientCG.
