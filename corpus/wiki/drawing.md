---
summary: How drawing the house in the browser works (built 2026-10-27) — the plan view and its shared linework, undo and redo with grouped steps, the Wall tool's exact corners and snap order, doors, windows, rooms and floors (the linter as the fit check, faces from split walls), and New house with scenes read from the API; the calls made while building, how walls meet at their ends (mitred, 2026-11-03), and what the printed sheet draws: attached walls, low walls as seen, veranda posts (2026-12-08).
updated: 2026-12-29
---

# Drawing the house

The owner's call (2026-10-21) is in [decisions.md](decisions.md#the-browser-draws-building-parts-never-free-geometry):
the browser draws building parts the way Revit and ArchiCAD do (pick a tool,
click points in a plan, type a length or an angle) and never free geometry.
Everything below was built on 2026-10-27. Roofs are not drawn yet.

## The plan view

`apps/web/src/ui/PlanView.tsx` and `apps/web/src/ui/plan/`, with the pure
transform in `apps/web/src/lib/plan-view.ts`. It is a surface in world metres;
the 1:100 sheet (`planSvg`) stays beside it, because `planSvg` throws on a
level with no walls and refits its sheet on every call.

- **One set of marks.** `wallSolids` and `openingMark` live in
  `packages/drawing/src/linework.ts`, in metres; the sheet projects them to
  paper and the plan view to pixels. `packages/drawing/test/plan-unchanged.test.ts`
  holds `planSvg` byte-identical to the output from before the move.
- **It draws every wall on the level**, boundary walls included, since this is
  where walls are selected; Fit on Greenhollow frames the whole plot. A level
  change keeps the view. Line weights are the sheet's, doubled, with a 0.6 px
  floor; a room label sits at the sheet's `labelPoint` (inside an L-shaped room too,
  2026-12-08) and drops out when the room is narrower than its name. Slabs are
  drawn faintly so a floor can be selected.
- **Selection** resolves to the `data-entity` of the mark under the click: an
  opening wins over its wall, a room sits under both, bare ground clears.
- **The pointer readout is a strip at the foot of the plan, `aria-live="off"`.**
  The app footer is a polite live region, so a coordinate there would be read
  aloud on every move, and `setStatus` would clear a standing alert.
- The wheel zooms about the pointer; a middle drag or Space + drag pans and keeps
  the selection.

## Undo and redo

`editDocument(mutate, { label, group })` keeps an undo and a redo stack in the
store, capped at `HISTORY_LIMIT` = 100 (about 68 KB a step on Greenhollow, so
the cap is cheap). Undo restores a document through the normal edit path:
re-lint, bump the revision. A load clears both stacks; a rejected edit leaves
them alone.

- **Grouping**: the last edit's group is module state, ended by undo, redo or a
  load. The sun slider and the paused playhead scrub share `solar`; every
  Inspector field groups by entity and field (`W-01:thickness`), so two commits
  to one field with nothing between are one step. The gizmo commits once, at
  the end of a drag.
- **Keys** (`ui/useUndoKeys.ts`): Ctrl or Cmd with Z, Shift+Z and Y on
  `window`. Text fields keep their own undo; a range input does not, because
  after a slider drag the focus is on the slider and Ctrl+Z must undo the drag.

## The Wall tool

The pure half is `apps/web/src/lib/drawing/` (`snap.ts`, `walls.ts`); the UI is
`ui/plan/` (`ToolBar.tsx`, `useWallTool.tsx`, `useSelectTool.tsx` with grips and
Delete, `SnapMarker.tsx`, and `tool.ts`, which `PlanSurface` hands every gesture
but pan and zoom).

- **Exact corners by construction.** A new wall starts on the chain's last point
  copied verbatim; an end snap returns stored coordinates; closing the loop
  reuses the first point's numbers. Typed lengths go along `directionOf(bearing)`,
  exact at the four compass points (`Math.cos(π/2)` is 6e-17), and the sum is
  cleaned of float noise. A test asserts the 8 × 6 box with `toEqual`.
- **The typed angle is a bearing**, clockwise from north, as in the Inspector
  and the document; not CAD's counter-clockwise from east.
- **Snap order**: end, middle, on wall, grid, then angle (within 3° of a multiple
  of 15°). A pixel tolerance for angles caught almost everywhere far from the
  start and hid the grid. A free point is rounded to the centimetre.
- Esc mid-wall drops that wall and ends the chain; Esc again returns to Select.
  A click back on the start after one wall is ignored. "4,2" and "4.2" both
  parse. Grips move every wall end within 1e-6 m of the corner; moving a
  `start` slides that wall's openings, since offsets run from `start`.

## Where walls meet

Since 2026-11-03 a wall's end is mitred where it shares the end with another
wall ([decisions-geometry.md](decisions-geometry.md)); before, each wall stopped
square and left a notch outside every corner.

- **One outline, three readers.** `wallEnds` in `packages/schema/src/derive/walls.ts`
  finds the walls sharing each end (within 1e-6 m, which the Wall tool's exact
  corners meet), and `wallOutline` turns that into the wall's plan outline. The
  mesh is extruded from it, the collider is cut to it (a convex hull for any
  piece that is not a rectangle) and `wallCorners` / `wallSolids` draw it.
  Neighbours always come from the whole level, as the mesh finds them, even
  where the sheet draws only the house.
- **Two walls** cut each end on the line through the two points where their faces
  cross: the bisector when they are equally thick, and still closed when not.
- **Three or more**: each face meets the nearest wall on its own side, and the
  end bends through the centreline point, so the walls tile the junction like
  slices. Elmsgate's yard walls and Greenhollow's hall partitions meet that way.
  A wall running straight on stays square, and so does one too short for both
  its mitres.
- **A stretch between openings** is the outline clipped square. A mitre can reach
  past an opening's edge (0.9 m along the inside face at a 15° corner, against
  the linter's 250 mm), and four points would have drawn that stretch as a bow
  tie.
- **The poché's stroke has a miter limit of 2** (`MITER_LIMIT`, sheet and plan
  view). The outside face meets a square corner's mitre at 45°, and SVG's
  default limit drew the join's point as a spike outside every corner.
- The mitre shows as a joint line across the poché, where the overlapping boxes
  drew their edges before.

## Doors, windows, rooms and floors

`lib/drawing/openings.ts` and `faces.ts`, with `ui/plan/useOpeningTool.tsx` and
`useAreaTools.tsx`.

- **The red ghost asks the linter.** `openingProblems` runs the three opening
  rules from `RULES` on the document with the candidate appended last to its
  wall and keeps the errors that point at it; nothing re-implements their
  arithmetic.
- **Faces.** Every wall is split wherever another meets or crosses it, so a
  partition ending mid-length on an outer wall still closes its rooms. A room is
  the smallest bounded face round the click, each edge moved in by its own
  wall's half thickness; a floor is the group's outside moved out. Walls with a
  free end are dropped from the outline.
- Ids: openings number from the document's highest `d-N` / `w-N` with no padding,
  rooms `r-<n>`, slabs `slab-<n>`. A new floor takes the level's most used slab
  material, then the document's. The Inspector finds openings and rooms.

## New house, and scenes from the API

`apps/web/src/lib/api.ts`, `lib/scene-source.ts` and `ui/SceneDialogs.tsx`.

- **One path in.** First load, the picker, New house and a reload after a stale
  save all call `openScene`, which asks the API for the file, also for a bundled
  scene the API doesn't list, and opens the bundled copy otherwise, through
  `SceneDocument.safeParse` either way. The API makes its list when it starts, so
  a file mended since is opened too (2026-12-25). A 404 opens the bundled copy
  without a word: there is no file. After any other answer the footer says "The
  API did not return greenhollow.scene.json. Opened the bundled copy", and the
  line about loaded assets leaves that sentence alone. The listing gives up after 1.5 s, and a non-OK answer counts as down,
  because Vite's proxy answers 502 when the API is stopped.
- **An open page keeps its scene when a scene file changes** (2026-12-24).
  `scenes.ts` accepts its own hot update. Without that, every Save under
  `npm run dev` made Vite replace the store as well, and the editor went empty.
  The open scene does not follow the file: a reload shows it, and a Save over a
  file that changed is refused as stale.
- **`x-scene-mtime` on PUT and POST.** Without it the version kept from the read
  went stale on the first save and the second save was refused.
- **What Save does with each answer** (2026-12-24). A 502, 503 or 504 is a proxy
  speaking for a stopped API: Save downloads the file and the edits stay
  unsaved. The API's own failures are a 500 and read as a refusal.
  - Saves run one at a time. A second press waits, then writes only if the
    document changed since, with the version the first one brought back. It
    writes the scene it was pressed for, even if another one is open by then.
  - A scene opened from the bundled copy has no version. Its first Save lists the
    scenes again, reads the file and compares both through `serializeScene`. It
    writes with the file's version if they match, and says "changed on disk" if
    they don't, or if the file does not parse.
  - The answer to a Save can be lost after the file was written (2026-12-25), and a
    500 can come after it too (2026-12-27). The page remembers each document it
    sent and got no answer for, or a 500 or more, until a Save is written or
    another scene is opened. On "changed on disk" it then reads the file, and goes
    on with that version if the file holds one of them.
  - A New house can be made the same way (2026-12-27). The page remembers its id
    until the house is opened. When the API says at the next press that the id
    exists, the page reads the file and opens it if it holds exactly the house of
    this press. Anything else in it, another capital in the title included, is
    "already a scene called ...".
  - Chromium sends a `PUT` or `POST` again by itself when a kept-open connection closes before the answer, and the page
    gets only the second answer (2026-12-29). On "changed on disk" it reads the file once more: a Save whose text is there
    counts as saved. A New house carries a key, by which the API [knows it](decisions-api.md) and answers as the first time.
  - A refusal for a scene that is no longer open is one status line with the file's
    name, and no dialog.
- A drawn house is a `*.scene.json` with no TypeScript builder (`hasBuilder:
  false` in `GET /api/scenes`); `npm run scenes` leaves it byte-identical.
  Drawing in a scene that has a builder warns once, because the next
  `npm run scenes` would erase the drawing.
- A drawn house whose file can't be read keeps a dimmed row in the picker, "lake-house.scene.json · cannot be read",
  after the scenes (2026-12-25). It can't be picked: there is no copy to open. It is a scene again after the file was
  mended and the API has scanned its folder, at a start or by `POST /api/reindex`. A bundled scene keeps its one row.
- The id is the title lowercased, accents stripped, words hyphenated
  ("Căsuța" → `casuta`); a title that cannot start with a letter is refused.
  "Save as a new house" copies the whole open document, unsaved edits included.
  A new house copies all the open scene's materials, so one made from
  Greenhollow starts with `materials-are-used` warnings until it uses them.
- With no API in the build, or the API stopped, the bundled scenes still open
  and New house is disabled with the reason in its title.

## What the printed sheet draws (2026-12-08)

The 1:100 sheet draws a building, not the plot. `subjectWalls` takes the envelope (the wall group, joined at shared
ends, enclosing the largest box), every wall inside its box, and since 2026-12-08 every group with an end within half
the envelope's thickest wall of that box: a porch's walls start on the house's outer face, a garage, greenhouse or
boundary wall stands clear. A wall lower than the cut plane is seen, not cut: its outline at `WEIGHT.seen`, no poché,
broken where an opening runs its full height, and no door symbol in that gap. A `veranda` run whose path lies on the
sheet, and whose posts the level's cut plane crosses, draws each post as a cut square of the run's width;
`verandaPosts` in `@solstice/schema` gives the stations, and the 3D veranda reads the same bay count. The overall
dimension strings measure everything drawn, so Greenhollow's ground sheet reads 15230 across with its porch posts.
Other runs, placements, fixtures, roofs and slabs stay off the sheet.
