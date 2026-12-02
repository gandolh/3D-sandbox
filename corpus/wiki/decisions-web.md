---
summary: Locked calls about the web app's controls (2026-11-11) — Base UI under components/ui, which wrapper does what, what stays native or on a title, the plan popovers, the Light, Dark and System switch with Solstice's dark first visit, the first-person camera (2026-12-02), and the View menu (Current, No roofs, Blueprint; 2026-11-30). Read before adding a control, touching the theme or changing how the viewport draws.
updated: 2026-12-02
---

# Web decisions

The counterpart to [decisions.md](decisions.md) for `apps/web`'s chrome. The look (Darkroom) is in decisions.md;
the engine is in [architecture.md](architecture.md). The rules are the estate's `base-ui` skill, which
`check-base-ui` enforces in `check:conventions` (strict since brief 06).

## Base UI under the app's controls

Base UI 1.9.0 is imported only in `apps/web/src/components/ui/`, one wrapper per primitive, styled with Tailwind
and the `@theme` tokens in `styles.css`. `cn()` (`src/lib/cn.ts`) is clsx and tailwind-merge told the z-index names.
The base rules sit in `@layer base`, so a utility beats them.

- **`Dialog`** is the three scene dialogs. An Escape guard (an Esc a control inside used is not the dialog's),
  initial focus on `[data-autofocus]`, else the first control, else the footer's first button, a Title and a
  labelled close control. New house sets `disablePointerDismissal`, because it holds a form. Base UI stops the Esc
  that closes a dialog at the document, so the plan tools' window listeners never see it and a half-drawn wall stays.
- **`Select`** takes `items`, so the scene picker reads `<id>.scene.json`, never the id. It replaces all six
  native selects (scene, shot, level, wall and floor material, room use). Tests open the popup and click the option.
- **`Checkbox`** (Context, Colliders) and **`Slider`** (animation time; solar time as an invisible scrub strip over
  the sun band, which shows only a focus outline). A slider's hidden input is a range, which `editsText` does not
  count, so Ctrl+Z still undoes from it.
- **`ToggleToolbar`** is the plan tools: one Tab stop, arrow keys along it, the chosen tool pressed and kept when
  pressed again. A disabled tool is `aria-disabled`, not `disabled`, so it stays in the ring and keeps its title.
- **`PointPopover`** is the room popover and the opening tool's typed distance. Portalled, non-modal, placed from an
  invisible anchor at the click (the one inline `style`, computed geometry). Only Esc closes it: the plan's own click
  handler decides every other dismissal, as before. The wall tool's typed field is still a plain panel.
- **`RadioGroup`** and **`ThemeSwitch`** are the theme switch.
- **`Scroll`** moved here from `ui/`.

**Left native, on purpose.** `Field`'s number inputs (commit on blur, Esc abandons; a `NumberField` would change
that), the options bars' text inputs, and the `title=` hints (many say why a disabled button is disabled, and a
disabled element gets no hover events, so a `Tooltip` would not fire).

**The swatch.** `Inspector.tsx`'s wall swatch takes its colour from the document's material, which no token can
name, so it is an inline style, recorded as a rule 5 exception in `scripts/conventions.json`.

## The theme

Light, Dark and System, kept in `localStorage` under `solstice.theme` (2026-11-25: the bare `theme` was shared with every app on the
domain; the bare value is read once to carry an old choice over and is never written or deleted). `data-theme` on `<html>` is the only mechanism:
`styles.css` keys the light palette off it and the dark one is `@theme`, with no `prefers-color-scheme` anywhere in
the stylesheet. `themeChoice` is what was picked; `theme` is the palette in force. `System` asks `matchMedia` and
follows its `change` event until another choice is made. A boot script in `index.html` sets the attribute before
the first paint, and every storage read and write is in a `try`, so the app works with storage blocked.

**A first visit is dark.** The estate's rule is light first (Q18); the owner kept the Darkroom decision (2026-11-10):
a path-traced render cannot be judged for exposure against a light surround. The default is one constant,
`DEFAULT_THEME`, which the boot script repeats and a test keeps in step. The switch is a `RadioGroup` and not a
`Select`, because a device-only picker is a filter-like choice (rule 16): three options worth showing at once, and
an arrow key may try each, since nothing is saved to a server.

## The first-person camera

Since 2026-12-02, after the owner asked for Space up, Ctrl down and "a 1st person with free move". It replaces
`OrbitControls` and the fly keys added on 2026-11-30 on top of it, and so overrides that day's ruling that the camera
and an orbit target move together. The camera keeps a position, a yaw about world Y and a pitch clamped to ±89°; there
is no target. It starts where the orbit started, at (-16, 9, -15) looking at (0, 2, 0).

**The mouse and touch.** Left-drag turns the view in place, a quarter of a degree a pixel, and the scene follows the
pointer: a drag right turns left and a drag down looks up, as the orbit's drag felt and as a grab in a street-level
viewer does. Right-drag pans along the camera's right and up vectors at 0.02 m a pixel, also following the pointer. The
wheel moves along the view, 0.5 m a notch, three times with Shift; a notch is 100 px, three lines or a page, and one
event moves at most three notches. Chrome sends Shift+wheel as `deltaX`, which is read when `deltaY` is 0. The canvas
`preventDefault`s every wheel event, so Ctrl+wheel and a trackpad pinch move the camera and never zoom the page, and it
suppresses the context menu, as `OrbitControls` did. One finger turns, two fingers pan by their midpoint and move along
the view by their spread (0.02 m a pixel), and the canvas carries `touch-none`. No pointer lock: the editor needs the
pointer for picking and the gizmo, and drag-to-look is how web model viewers do first person.

**A click selects, a drag only looks.** A press selects on release, with the left button or a single touch, and only
if the pointer never went 4 px from where it went down. A press the gizmo takes is not tracked, so it neither looks nor
selects: TransformControls' listeners run first, so `gizmo.dragging` is already true at the engine's pointer-down, and
already false again at its pointer-up. The gizmo's drag and a render stop every look, pan, wheel and touch move, as they
disabled the orbit; a click during a render still selects, as it did before.

**The keys.** W and S move along the view flattened onto the ground, A and D strafe, Space goes up, either Ctrl goes
down, E and Q stay as a second up and down pair (they sit beside WASD and make no browser shortcut), Shift is three
times faster. The speed is fixed: 4 m/s, 12 with Shift, times the frame's delta capped at 0.1 s, so a background tab
cannot throw the camera. Two keys at once go no faster than one, and two keys for the same way (Space and E) count once.
Keys are read by `KeyboardEvent.code`, so AZERTY and QWERTY share the same physical keys. Every move, framing a shot
included, keeps the eye at least 0.2 m above the ground (`aboveGround`).

**What the keys ignore.** Any key in a text field (`editsText`) or while the plan is open, so the plan's Space+drag pan
and tool keys never meet them; any key with Alt or Meta held; any key with Ctrl held except Ctrl itself and Shift, so
Ctrl+Z stays undo and a fast descent does not depend on whether Shift or Ctrl went down first. Space is left to a
focused control that Space presses (`takesSpace`: a button, input, select, textarea or summary, or the role button,
checkbox, radio, switch, combobox, slider, spinbutton, tab, option or a menu item, which covers every Base UI wrapper in
the toolbar). A press on the canvas blurs the focused control, so after a click in the view Space flies. When Space
flies its default, the page scroll, is prevented, repeats included. A window blur, the tab hiding or the plan opening
drops every held key, and a release is never ignored.

**Ctrl and the browser.** A page cannot stop Ctrl+W (close tab), Ctrl+T or Ctrl+N in Chrome. So while Ctrl is held as
the down key a `beforeunload` listener calls `preventDefault()`, and Ctrl+W pressed by habit asks "Leave site?" instead
of closing the tab. The listener comes off on the last Ctrl's keyup, a blur, the tab hiding, the plan opening, or a
keydown without `ctrlKey` (a Ctrl whose keyup went to another window), so it does not stay on the page.

**Shots.** `frameShot` places the camera at the shot's position with the shot's field of view and turns it to the
shot's target with `lookFrom`, the yaw and pitch that `shotCamera`'s `lookAt` gives (a test compares the two for five
shots). A viewport render clones the camera as it is.

**Where it lives.** `engine/cameraKeys.ts` (keys and yaw to a movement vector, `startsFly`, `aboveGround`),
`engine/look.ts` (the look, pan, wheel, pinch and click maths), `engine/firstPersonControls.ts` (the pointer, wheel and
touch handlers, holding the yaw and pitch, as `OrbitControls` was a class of its own), `ui/cameraKeyRules.ts`
(`bindCameraKeys`, `takesSpace`, `blurFocusedControl`) and `SandboxEngine` (the gizmo and render hooks and the frame
loop). The camera's place is not part of the scene document, and nothing is saved.

**Seen while checking it (2026-12-02).** After a shot is picked, focus stays in the shot menu until a click in the view,
so keys go to the menu. Base UI hands focus back to the menu's trigger when the popup finishes closing, so a click in
the view during that close is undone: the close is a 100 ms transition, which took several seconds under SwiftShader.

## The View menu

Added 2026-11-30, after the owner asked for "a mode dropdown" with blueprint, rooms without roof, and the current look.
A `Select` in the toolbar, labelled View, picks **Current** (the default), **No roofs** or **Blueprint**. It is a `Select`
and not a `RadioGroup`, unlike the theme switch beside it and against the base-ui skill's rule 16 (a view mode kept on
the device is a `RadioGroup`): the owner asked for a dropdown, and the toolbar has no room for a second row of three
segments. Nothing is saved to a server, so the rule's real concern (an arrow key that writes) does not arise.

**A view setting, not scene data.** The store keeps it under `solstice.viewMode` (`readViewMode`, `setViewMode`, each
storage call in a `try`). Picking one edits nothing: no revision bump, no undo step, nothing for Save to write.
`Viewport` hands it to `SandboxEngine.setViewMode`. **Renders ignore it**: `startRender` builds its scene inside
`inSavedLook`, which switches to Current, clones, and switches back, so the tracer gets the roofs, materials and sun as
saved. The menu stays live during a render for the same reason.

**`engine/viewMode.ts`** (`ViewModeLayer`) records everything it changes and owns everything it makes. `apply(root,
mode)` undoes the last mode first; `clear()` puts each mesh's material and each roof's visibility back and disposes the
edge geometries, fills and line materials. `SandboxEngine` clears it before every regeneration and reapplies it to the
new root. Measured in the dev app on Greenhollow: before 50 switches `renderer.info.memory` read 62 geometries and 4
textures (214 GL buffers, 12 GL textures, 9 programs); in a blueprint 116 geometries; after the 50th switch, back to
Current, all five numbers were back where they started. A blueprint costs about 19 ms to build on Greenhollow (in Node,
with proxy models), paid on every regeneration while it is on.

- **No roofs** hides every `roof:*` mesh and nothing else. The engine's pick skips hidden objects (three's raycaster
  does not), so a click where a roof was reaches the wall or room under it.
- **Blueprint** is unlit: the sun, the sky light and the dome are hidden, and the background is the ground's blue
  (`BLUEPRINT.ground`, `#153b6b`, which the terrain shares). Every mesh gets a flat `MeshBasicMaterial` a step lighter
  (`#22528c`), not tone mapped, keeping its side, pushed back with a polygon offset so its own edges draw over it. Solids
  get white edges at creases over 30° (`EdgesGeometry` into `LineSegments2`, children of the mesh, never picked), drawn
  with the plan's pens on the plan view's screen scale (sheet mm × 2, at least 0.6 px): walls, slabs and roofs at the
  cut weight, placements and runs at the seen weight, everything else fine. Instanced meshes (scatter proxies, a
  climber's leaves) and cut-out impostors are foliage: filled with no lines, an impostor keeping its outline through a
  shader patch that reads only the atlas's alpha.
- **Switching back** restores the lights and the sky by solving the sun again (`applySolar(lastSolar)`); a solar change
  while in a blueprint, such as playback, reapplies the blueprint's environment after it.
