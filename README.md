# Solstice

Draw a house and its plot in the browser, and see them under the sun they would really get: the real place, the real
date, the real hour.

<p align="center">
  <img src="docs/images/sun-path.gif" width="100%" alt="A smallholding seen from above while the clock runs from 07:30 to 19:30: the shadows of the house, the pergola and the hedges swing round the plot">
</p>

**Status:** Personal project, in active development. A copy of the editor is on its owner's server under `/solstice/`,
older than `main`. The [status page](corpus/wiki/status.md) says what was built when, and what still waits for a deploy.

## What it does

- **Look round.** Fly through the plot or press G to walk: walls stop you, doors let you through. The View menu takes the
  roofs off.
- **Follow the sun.** It stands where it would for the scene's latitude, date and time, and you can play a whole day.
- **Draw.** Walls with typed lengths and bearings, doors and windows on them, rooms and floors filled from closed walls,
  furniture dropped onto the floor. With undo.
- **Read the plan.** The same house as a measured floor plan in SVG, with room names, areas and door swings.
- **Render.** Photorealistic stills, one shot or a list of them, on your own graphics card.
- **Catch mistakes.** A linter finds what a drawing hides, such as two windows that overlap.

A house is a JSON file you can compare and review line by line, which a SketchUp or Blender file isn't. There's no AI
inside, no roof tool yet, and no video.

## Screenshots

New house: four walls with typed sizes, a door, two windows, a room, Save.

<img src="docs/images/draw-house.gif" width="100%" alt="Drawing a new house called Sample Cottage: walls of 8, 6, 8 and 6 metres, a door in the south wall, windows north and east, then a living room of 44.7 square metres, saved">

| A wall, with its size and windows | The plan sheet |
|---|---|
| ![The garden side of a house with a tiled roof at 10:15. Wall W-02 is picked in the tree, and the panel lists its length, height, thickness and bearing and its three windows](docs/images/wall-inspector.webp) | ![The ground floor at 1:100: living room, kitchen, two bedrooms, bathroom and hall with their areas, a scale bar and a north arrow](docs/images/plan.webp) |

The living room at 12:30, with the roof off:

<img src="docs/images/living-room.webp" width="100%" alt="Inside the house in noon sun: a dark stove, a sofa, a low table and a rocking chair on a red rug, and a dining table with ladder-back chairs on oak planks">

The house and the plot are invented. [docs/images/shots.md](docs/images/shots.md) has the recipe.

## How it works

A scene is one JSON document, and everything else is worked out from it: the meshes, the sun, the collisions, the plan
and the timeline, each in its own package. The web app puts them together in WebGL2. An optional API saves edits back to
the files, and a command-line tool lints a scene and draws its plan without a browser. More in
[docs/architecture.md](docs/architecture.md).

## Run it locally

You need Node 26 and npm 11.21.3 or later.

```bash
npm ci
npm run build        # the editor needs the built packages
npm run dev          # http://localhost:5173
```

Without the models and textures, materials show as flat colours and furniture as simple shapes.
`bash assets-src/download.sh` fetches them, about 320 MB. Run `npm run api` in a second terminal for **New house** and to
save into the files; without it, Save downloads the scene.

Final renders need a real graphics card. [docs/getting-started.md](docs/getting-started.md) covers that, the scenes, the
settings and the checks.

## Without a browser

```bash
npm run solstice -- lint scenes/greenhollow.scene.json
npm run solstice -- plan scenes/greenhollow.scene.json --out greenhollow.svg
```

`lint --json` prints the findings for a script, and `plan` refuses a scene with errors. An agent can edit the JSON, lint
it, draw the plan and look.

## Project layout

| Path | What lives there |
|---|---|
| `packages/` | The scene format, geometry, sun, physics, plan drawing, timeline |
| `apps/web` | The editor and the renderer |
| `apps/api` | The optional API that writes scene files |
| `apps/cli` | `lint` and `plan` |
| `scenes/` | Three houses: a smallholding, a town house, a test case |
| `assets/`, `assets-src/` | The list of models and textures, and the scripts that fetch them |
| `docs/` | Setup, architecture, and the images used here |
| `corpus/` | The project's wiki: decisions, status and the briefs that built it |

## Docs

- [docs/](docs/README.md): setup and architecture
- [corpus/](corpus/index.md): start with [overview.md](corpus/wiki/overview.md), and read
  [decisions.md](corpus/wiki/decisions.md) before a structural change

## License

No license yet; all rights reserved. The models and textures are CC0, from Poly Haven and ambientCG.
