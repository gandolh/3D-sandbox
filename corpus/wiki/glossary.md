---
summary: Canonical vocabulary — the terms Solstice uses in a specific way, and the synonyms they displace.
updated: 2026-12-08
---

# Glossary

**Scene document**:
The parametric JSON description of one site, and the thing the app, the API and
the renderer read. Geometry is derived from it and never stored alongside it.
Most scenes have a builder that writes it; a drawn scene has none, so its
document is its only source.
_Avoid_: scene file, model, project, save file
_In the UI_: "scene file" where the text is about the `.scene.json` on disk ("saved as a new scene file"), and "house"
for a new drawn scene (the New house button and its dialogs). Both plain words stay (2026-12-08).

**Builder**:
A TypeScript module in `scenes/src/` that composes one scene document with loops
and helpers. `npm run scenes` evaluates it and writes that scene's JSON,
replacing whatever was there.
_Avoid_: generator (the geometry generator is a different thing), script, source

**Drawn scene**:
A scene document made in the browser, by New house or by saving a copy, with no
builder. Its JSON is its only source, and the scene build never touches it.
_Avoid_: browser scene, user scene, hand-drawn scene

**Subject**:
The fidelity tier holding fully-detailed, parametric, editable geometry — the
house and its immediate site. Authored entity by entity.
_Avoid_: foreground, main model, hero geometry

**Context**:
The fidelity tier holding ambient surroundings — forest, neighbouring building
masses, street. Declared as scatter rules rather than individual entities, and
realised through instancing at reduced detail.
_Avoid_: background, environment, surroundings

**Solar time**:
A date, a clock time and a site latitude/longitude, resolving to a sun altitude
and azimuth. Drives the sun vector, the sky, and the matched HDRI.
_Avoid_: time of day, daylight, sun settings

**Animation time**:
The timeline playhead, in seconds, over which scene properties are keyframed —
including the solar scalar, which is how a sun-path study becomes one tween.
Evaluated by `packages/animation`; driven by anime.js; applied to the **engine**,
never to the document, because an edit per frame regenerates the scene per frame.
_Avoid_: timeline, playback, time

**Shot**:
A named, saved combination of camera pose, solar time, HDRI and render settings.
Stored in the scene document, so a render is reproducible without being stored.
_Avoid_: view, camera, bookmark, preset

**Linter**:
The semantic and referential validation pass that runs after Zod parsing. Zod
checks shape; the linter checks meaning.
_Avoid_: validator, checker

**Opening**:
A void cut into a wall — a door or a window. Positioned along its host wall by
offset, never by world coordinates.
_Avoid_: hole, window, door, aperture, void

**Run**:
A linear feature carried along a path — a hedge, a fence, a colonnade, a
pergola or a veranda. All five are one profile extruded or repeated along a
polyline; they differ only in what stands on it. Deliberately *not* a `Wall`: a wall is a
building element that lives inside a level and is judged against the roof above
it, and a hedge has neither.
_Avoid_: linear feature, border, fence (a fence is one kind of run), landscape wall

**Veranda**:
A run of one row of square timber posts under a beam, with a knee brace from
each post to the beam: the open front of a Romanian house, the *prispă*. Its
`width` is the post's section, not a span.
_Avoid_: colonnade (two rows of posts `width` apart), porch (the space, not the
run), prispă in code

**Shed roof**:
A roof of one plane that leans on a wall at its high edge and slopes down toward
its `fall`, a bearing. Its `baseElevation` is the underside at the low eave, as
a flat roof's is its underside.
_Avoid_: lean-to in the document (the kind is `shed`), mono-pitch, skillion

**Fixture**:
A fitted thing drawn from the document to the room: kitchen units, a wardrobe, a
bed, sanitary ware or a rug, one of ten kinds in `subject.fixtures`, sized by
kind. Not a model: a placement puts a downloaded asset somewhere; a fixture is
built from its numbers, the way a run is. In tests, `fixtures.ts` is still the
test document.
_Avoid_: fitting, furniture (loose furniture is placements), unit (one kind of
fixture)

**Floor finish**:
A room's own floor, named by `Room.floor`: one face 1 cm above the level's
slab, in its own material. A room without one shows the slab.
_Avoid_: floor slab, flooring, floor covering (a rug is a fixture)

**Structure**:
A connected group of walls — walls that share an endpoint. What distinguishes
the house from the garage on the same level, without the document having to say
so. Roofs are judged against the structure they mostly sit over, which is why a
roof never names the walls it covers.
_Avoid_: building, mass (a `BuildingMass` is a context-tier thing entirely)
_In the UI_: the Floor tool says "Click inside a building"; the plain word stays (2026-12-08).

**Planting height**:
A scatter field's nominal instance height in metres, before `scaleRange`. A real
property of what is planted — a rose bed and an apple orchard differ by it — not
a rendering hint, and the thing that lets proxy geometry be the right size
before the asset manifest exists.
_Avoid_: proxy size, tree height

**Manifest**:
The generated index of assets actually present in `assets-src/`. Not
hand-maintained — scanning the files is what keeps it honest — and it is what
arms the `asset-resolves` lint rule. A scene may only name assets in it.
_Avoid_: asset list, asset registry, catalogue

**Plan view**:
The editable drawing of one level, in world metres and cut at 1.2 m, where the
tools work. Not the sheet.
_Avoid_: floor plan, top view, 2D view

**Sheet**:
The 1:100 plan drawing of a level that `planSvg` produces, for reading and
printing. Nothing is drawn on it.
_Avoid_: plan (on its own), drawing

**Tool**:
A mode of the plan view that turns clicks into one kind of building part: the
Wall, Door, Window, Room and Floor tools. Select is the tool that edits parts
that already exist.
_Avoid_: command, brush, mode

**Free geometry**:
Lines, shapes or meshes with no building meaning. The browser never draws it;
every stroke a tool makes becomes a wall, an opening, a room, a slab or a roof.
_Avoid_: sketch, linework, CAD drawing

## A word with three meanings

**Plan** names three different things. `Plan` in the schema is a point in plan,
`[x, z]` in metres. The plan view is where the house is drawn. The sheet is the
1:100 drawing. Say "plan point", "plan view" or "sheet" whenever the bare word
could be read two ways. In the UI the toolbar button that opens the plan view stays "Plan", since the toolbar is
already wider than 1280 px; the surface's accessible name says "Plan view" (2026-12-08).
