---
summary: Locked calls about a house's interior in the scene document (2026-12-03) — a room's floor finish 1 cm above the slab, the ten kinds of fitted fixture drawn from the document rather than sourced, their sizes, level, lint, colliders, and why fronts are blocks; the rules a furnished room keeps (routes, door swings, windows, walls) and how they are measured; how a placement tilts to hang a flat model on a wall; and why blended glass with no alpha source draws as clear glazing (2026-12-08). Read before changing Room.floor, Fixture, packages/geometry/src/subject/fixtures.ts or prepareAsset's materials, or before furnishing a room.
updated: 2026-12-25
---

# Interior decisions

Split from [decisions-scene.md](decisions-scene.md), which was full: these are the calls about what a scene document
says inside a house, beyond its walls and rooms. Settled, like the rest.

## Fitted fixtures are drawn from the document, and a room may take a floor finish (2026-12-03)

No CC0-site-wide library holds a bath, a WC, a basin, a kitchen unit or a wardrobe (Poly Haven's 522 models were
listed on 2026-12-02), and the low-poly CC0 sets would sit badly beside photoreal furniture. Fitted things are
architecture anyway, drawn to the room as walls and runs are, so the document draws them. Both fields are additive and
optional, so `schemaVersion` stays at 1 and a document without them is written back without them.

- **`Room.floor`** names a material. The generator draws the room's polygon as one upward face 0.01 m
  (`FLOOR_FINISH`) above the level, `floor:<room id>`, with no sides and no collider. The slab's top is at the
  elevation, so nothing is coplanar; a model or a fixture in a finished room stands on the finish, y = elevation +
  0.01. Its UVs go through `boxProjectUv`, so `textureRotation` sets a plank floor's direction.
- **`subject.fixtures`** holds `Fixture`s of ten kinds: base-units, wall-units, tall-unit, wardrobe, bed, bath,
  shower, wc, basin and rug. `position` is the footprint's centre in plan and the underside in height; `rotationY` 0
  faces +Z, turned as a placement is; `width` (along the front), `depth` and `height` default by kind
  (`FIXTURE_SIZES`) and are written back filled. `material` is the body; `finish` is the second material of the four
  kinds that draw one (the worktop, the duvet, the glass, the basin's cabinet). Sizes are bounded to 0.01 to 6 m in
  the schema, as coordinates are ([budgets.md](budgets.md)).
- **A fixture's level** is found from its underside: the level whose span, from 5 cm below its floor to its top, holds
  it, so wall units at 1.45 m belong to the ground floor. `fixture-in-a-room` warns when the footprint is not inside a
  room of that level, measured as area outside the room, so an L-shaped hall holds a runner. `fixture-clear-of-walls`
  warns when the footprint overlaps a wall's outline where their heights overlap.
- **Every kind stays inside its declared box**, so the collider, the lint footprint and the mesh agree. The one
  exception is the bed's headboard, 1.0 m above its underside; a bed's `height` is its mattress top.
- **Fronts are blocks, not skins.** three.js draws a mesh's back faces into the shadow map, so an 18 mm front
  self-shadowed in stripes. Each front reaches back into the carcass, which shows 18 mm back in the 3 mm grooves. The
  rug and the shower's glass, thin by nature, cast no shadow.
- *Rejected*: a slab per room for the floor. It would be coplanar with the house slab and fight it, as the grass did.
- *Rejected*: per-asset-licensed models from Sketchfab or BlendSwap (see "Honest substitution over per-asset licence hunting" in
  [decisions-scene.md](decisions-scene.md)).
- *Rejected*: one `Fixture` object filling its sizes in a transform. The API encodes its responses through the schema,
  and a transform cannot be encoded; a discriminated union whose members default their own sizes can.
- *Consequence*: `Material` has no transparency, so a shower's glass is an opaque pane until a material can say so.
- *Consequence*: the plan sheet draws no fixtures, as it draws no placements or runs; the editor picks, moves and
  inspects them from task 23.

## Furnishing a room: the rules and how they are measured (2026-12-03)

Greenhollow's day rooms were furnished by these rules, and the bedrooms follow them.

- **Routes:** a 0.9 m disc passes between every pair of a room's doors, measured from 0.6 m in front of each door.
- **Door swings:** nothing stands, or lies, in a swing as the plan draws it (`openingMark`: hinge at the opening's
  start, radius its width, on the wall's left).
- **Windows:** nothing taller than the sill stands within 0.6 m of the wall face across the window's width.
- **Walls and floors:** a piece against a wall sits 2 cm off it; models and fixtures stand on the finish at y 0.01, and
  on a rug at 0.02.
- **Drop to floor stands a model there too** (2026-12-25): a model that comes to rest on a slab is put on the highest
  finish or rug under it, up to 3 cm above the slab (`floorCovers` in `packages/physics/src/colliders.ts`). Neither has
  a collider, and the status line still names the slab.
- Lint checks a fixture against rooms and walls only, not against another fixture or a placement, so the rest was
  measured by a scratch script on the built scene (2 cm grid, placements as their measured boxes).
- *Consequence* (superseded the same day by the tilt below): a placement turned about y only, so the plates first lay
  on the dresser's counter.
- **A placement can tilt** (`rotationX`, -90 to 90 degrees, optional; 2026-12-03): the model tilts about its own x axis
  through its bottom centre, then turns by `rotationY` (Euler `YXZ`), and its collider is a yaw-only box on the tilted
  bounds. To hang a flat model face-out on a wall: `rotationX` 90, `rotationY` facing into the room, `position` at the
  wall face plus `OFF_WALL` along that facing, its y the model's centre height. A turn about y on a hung model swings an
  edge into the wall, so hung models face the wall square.
- **An upright model hung on a wall needs half its depth more** (2026-12-11): with no tilt its `position` is the footprint's
  centre, not its back, so Greenhollow's picture frame stands at the wall face plus `OFF_WALL` plus half of 0.033 m.
- **Blended glass with no alpha source is glazing** (2026-12-08). `GLTFLoader` turns `alphaMode: BLEND` into
  `transparent` with no depth write and keeps the opacity at the base colour's alpha. When that is 1, there is no
  `alphaMap`, no transmission, and the colour map is absent or a JPEG (`texture.userData.mimeType`), nothing can lower
  the alpha and the pane draws opaque: `hanging_picture_frame_02`'s glass was a black panel over its painting.
  `prepareAsset` sets such a material's opacity to 0.1 and marks its part `glazing`, and `generateScene` gives that
  mesh no shadow, as a fixture's glass casts none. Kept, not dropped, so a frame still reads as glazed. A PNG or WebP
  map may carry alpha and is left as loaded. Of the models downloaded on 2026-12-08 it catches two: the frame's glass
  and `electric_stove`'s oven door, whose window now shows the dark oven inside.

## Fixtures in the editor

Since 2026-12-04 a fixture is an editor entity like a placement. `findEntity` returns a `fixture` kind and `translateEntity` moves its x and z by the drag, one undo step per drag; the engine boxes the group `fixture:<id>` and puts the gizmo at the world origin, as for a placement. The scene tree lists fixtures under a "Fixtures" group after the placements, a glyph per kind, and the Inspector shows one read-only: id, kind, size (defaults filled in), material and finish. Sizes, kind and materials are edited in the scene file. The plan view draws no fixtures. A drag can leave a fixture outside its room, and the lint warnings `fixture-in-a-room` and `fixture-clear-of-walls` then show under it in the Inspector.
