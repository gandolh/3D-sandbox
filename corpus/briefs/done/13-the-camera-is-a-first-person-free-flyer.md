# Task 13: The camera is a first-person free flyer

**Depends on:** nothing.

**Builder:** Opus (it replaces the viewport's camera controls and the input rules around them).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-12-02 the owner wrote: "On solstice, press space to go upper, ctrl to go lower. Also assume that you are a 1st
person with free move."

Today the viewport camera is three's `OrbitControls` (`apps/web/src/engine/SandboxEngine.ts`, constructor): left-drag
orbits about a target, right-drag pans, the wheel zooms toward the target, and `maxPolarAngle` keeps the view above the
ground. Task 09 (2026-11-30) added fly keys on top: W and S along the flattened view, A and D strafe, E up, Q down,
Shift three times faster, speed scaled by the distance to the orbit target (`engine/cameraKeys.ts`, `flyDelta`). The
keys are bound on `window` in `ui/Viewport.tsx`, read by `KeyboardEvent.code`, ignored in a text field (`editsText`),
while the plan is open, and with Ctrl, Alt or Meta held. A pointer-down on the canvas selects what is under it at
once (`onPointerDown`), so every orbit drag also changes the selection. The calls are in
[decisions-web.md](../../wiki/decisions-web.md), "The camera's fly keys".

Gravity and walking are task 14; the keys manual is task 15. This task is the free-flying first-person camera.

## Decisions

All settled. None of them is open.

- **First person replaces the orbit.** `OrbitControls` goes. The camera keeps a position, a yaw (about world Y) and a
  pitch (clamped to ±89°); there is no target. This overrides the 2026-11-30 ruling that the camera and an orbit target
  move together.
- **The mouse.** Left-drag turns the view in place (yaw and pitch, about 0.25° per pixel), the way left-drag orbited
  before. Right-drag pans: the camera slides along its own right and up vectors. The wheel moves the camera along the
  view direction, 0.5 m a notch, three times with Shift. The canvas keeps suppressing the context menu, as
  `OrbitControls` did, so right-drag works. No pointer lock: the editor needs the pointer for picking and
  the gizmo, and drag-to-look is how web model viewers do first person.
- **A click selects, a drag only looks.** Selection moves from pointer-down to pointer-up, and only when the pointer
  moved less than 4 px in between. Dragging the gizmo still turns the look off while it moves, as it turned the orbit
  off.
- **Touch, for Chrome on Android.** One finger turns the view, two fingers pinch to move along the view direction and
  drag to pan, a tap selects. The canvas sets `touch-action: none`.
- **The keys.** W and S move along the view direction flattened onto the ground, A and D strafe, **Space goes up and
  Ctrl goes down** (`ControlLeft`, `ControlRight`), Shift is three times faster. E and Q stay as a second pair for up
  and down, because they combine safely with WASD (see Ctrl below). Two keys at once go no faster than one, as now.
- **Speed is fixed now that there is no target:** 4 m/s, 12 m/s with Shift, times the frame's delta capped at 0.1 s,
  as before.
- **The camera stays above the ground:** its eye never goes below y = 0.2 m, the way `maxPolarAngle` kept the orbit
  above it.
- **Ctrl and the browser.** A page cannot stop Ctrl+W (close tab), Ctrl+T or Ctrl+N in Chrome. So: the Ctrl keydown
  itself starts the descent; every other key with Ctrl held stays ignored, as today (Ctrl+Z stays undo); and while Ctrl
  is held as the down key the viewport adds a `beforeunload` listener that calls `preventDefault()`, so Ctrl+W pressed
  by habit asks "Leave site?" instead of closing the tab. The listener comes off on Ctrl's keyup, a blur or the tab
  hiding, so it does not stay on the page. A wheel event with Ctrl held is `preventDefault`ed on the canvas, so it
  moves the camera instead of zooming the page.
- **Space and focused controls.** Space presses a focused button, checkbox, radio, switch, select trigger or slider; the
  viewport leaves Space alone when focus is on one of those (and on a text field, as for every key). A pointer-down on
  the canvas blurs the focused control, so after any click in the view Space flies. When the 3D keys act, Space's
  default (page scroll) is prevented.
- **The plan view keeps its keys.** The 3D keys stay ignored while the plan is open (today's rule), so the plan's
  Space+drag pan and its tool keys never meet them.
- **Shots.** `frameShot` places the camera at the shot's position and turns it to look at the shot's target, setting yaw
  and pitch from that. A viewport render still clones the camera as it is.
- **The pure parts are modules with tests**: the look maths (pointer delta to yaw and pitch, the clamp) and the move
  maths (`cameraKeys.ts` reworked: key set, yaw and delta to a movement vector, the new keys, the ground floor).

## Files you OWN

- `apps/web/src/engine/SandboxEngine.ts`, `apps/web/src/engine/cameraKeys.ts`, a new `apps/web/src/engine/look.ts` (or
  similar) beside them
- `apps/web/src/ui/Viewport.tsx`
- `apps/web/test/camera-keys.test.ts` and a new test for the look maths
- `corpus/` pages for this task: the outcome, `log.md`, "The camera's fly keys" in
  [decisions-web.md](../../wiki/decisions-web.md) rewritten as the first-person camera

## Files you must NOT touch

- `packages/*`, the API, the scene files, the plan view (`ui/plan/`, `ui/PlanView.tsx`).

## Steps

1. Rework `cameraKeys.ts` and its tests for the new keys, the fixed speed and the ground floor.
2. The look module and its tests.
3. Replace `OrbitControls` in the engine: look, pan, wheel, touch, click-versus-drag selection, `frameShot`, the render
   path that disabled the orbit.
4. The Viewport's key rules: Ctrl as a key, the `beforeunload` guard, Space and focused controls, the canvas blur.
5. Try it by hand in the dev app: look around, fly through Greenhollow's front door with W and Space and Ctrl, pick a
   wall with a click, drag the gizmo, frame each shot, render nothing. Click a toolbar button, then click the canvas and press Space: the camera rises and the button is not
   pressed again. Before and after shots at 1280x800 (light) and 390x844 (dark) into
   `corpus/verify/2026-12-02-camera/`.

## Acceptance

- [ ] The tests cover each key (Space, both Ctrls, E and Q, WASD, Shift), two keys at once, the ground floor, the ignored
      cases (text field, focused button for Space, plan open, Ctrl with another key), the look clamp and the
      click-versus-drag threshold.
- [ ] In the dev app the view turns with a drag, moves with the keys and the wheel, a click still selects, and the
      gizmo still drags.
- [ ] A test shows the `beforeunload` listener is added on Ctrl's keydown and removed on its keyup, on a blur and when
      the tab hides.
- [ ] `npm run check` exits 0.

## Owner steps

- `node cli.ts solstice deploy` from the vps-deploy checkout.
- Once, on the live site: hold Ctrl and press W. The browser should ask before leaving instead of closing the tab.

## Owner decisions

- Asked 2026-12-02 (owner): Space up, Ctrl down, first person with free movement. Dropping the orbit, drag-to-look, the
  speeds, keeping E and Q, the `beforeunload` guard and the click threshold are the controller's calls.

## Outcome

Built 2026-12-02. `OrbitControls` is gone. The camera keeps a position, a yaw and a pitch (±89°) and starts where the
orbit started, looking at the same spot, so the first view is unchanged: the before and after start shots are
pixel-identical in the viewport. `engine/cameraKeys.ts` turns the held keys and the yaw into a move (Space and either
Ctrl join E and Q, 4 m/s or 12 with Shift, `aboveGround` keeps the eye 0.2 m up). `engine/look.ts` holds the look, pan,
wheel, pinch and click maths. `engine/firstPersonControls.ts` is the pointer, wheel and touch handling: left-drag
turns, right-drag pans, the wheel moves along the view, one finger turns, two pinch and pan, and a press selects on
release under 4 px. `ui/cameraKeyRules.ts` binds the keys on `window`, leaves Space to focused controls, blurs the
focused control on a canvas press and holds the `beforeunload` guard while Ctrl flies down. The calls are in
[decisions-web.md](../../wiki/decisions-web.md), "The first-person camera".

- **Commits:** 1ce168d "Space and Ctrl fly the camera up and down at a fixed speed" (step 1), 26b0b53 "Add the look
  maths for a first-person camera" (step 2), 6f41419 "Replace the orbit with a first-person camera" (step 3), 4c01614
  "Guard Ctrl+W while Ctrl flies down, and leave Space to focused controls" (step 4), bdc7446 "Move the first-person
  controls out of SandboxEngine" (see Deviations), then the closeout commit.
- **Checks run:** `npm run check` exits 0 at bdc7446 (all twelve steps, 898 tests), including
  `apps/web/test/camera-keys.test.ts`, `look.test.ts` and `camera-key-rules.test.tsx`. The closeout commit changes only
  `corpus/`, and `npm run lint:corpus` passed after it. The dev app was tried on the final code in headless Chromium on
  SwiftShader (below).
- **Checks skipped:** the 390x844 dark shots (the layout has no phone width; the viewport is 0 px wide there, already
  under Open in [status.md](../../wiki/status.md)). A real Ctrl+W was never sent: the guard was checked by dispatching a
  cancelable `beforeunload` while Ctrl was held (prevented) and after its release (not). No render: software GL does
  not finish one, so "a render stops every camera move" and "a click during a render still selects" are read from the
  code, not run. Touch ran through CDP at desktop width, not on an Android phone. Shift+wheel as `deltaX` and line or
  page wheel deltas are covered by unit tests only.
- **Owner steps:** `node cli.ts solstice deploy` from the vps-deploy checkout (web client only). Then once, on the live
  site: hold Ctrl and press W; the browser should ask before leaving instead of closing the tab.

The shots are in [verify/2026-12-02-camera](../../verify/2026-12-02-camera/): headless Chromium on SwiftShader, the dev
server on the bundled scenes, Greenhollow with the solar clock at 12:30, 1280x800 light. Before: the start view, a
200 px left-drag (the orbit swings round its target) and the Approach shot. After: the same three (the drag now turns
in place), the walk from the gate to the front door with W, Ctrl down to the hall floor and Space up over the walls,
Ctrl held outside until the eye stops at the floor, a click that selects B-01, a gizmo drag that moves it (Undo reads
"Undo Move B-01"), six wheel notches forward, a right-drag pan, Colliders ticked then the canvas clicked and Space held
(the camera rises and Colliders stays ticked), touch (one finger turns, a pinch moves forward, two fingers pan, a tap
selects B-01) and Greenhollow's other three shots framed. The Approach pair differs along edges by a small shift. The
new aim matches `shotCamera`'s in `look.test.ts`; the before was framed in the page load that had just orbit-dragged,
and `OrbitControls`' damping keeps turning for a while after a drag, which is the likely cause (not confirmed).

Deviations:

- Shift counts with Ctrl held, though the brief keeps every other key with Ctrl held ignored: Shift alone is no browser
  shortcut, and without it a fast descent would depend on which key went down first
  (`apps/web/src/engine/cameraKeys.ts:73`).
- A keydown without `ctrlKey` while Ctrl is held as the down key releases it and its guard, for a Ctrl whose keyup went
  to another window (`apps/web/src/ui/cameraKeyRules.ts:65`).
- Two files the brief does not name: `ui/cameraKeyRules.ts` with `test/camera-key-rules.test.tsx`, so the key rules
  and the guard can be tested without a WebGL renderer, and `engine/firstPersonControls.ts`, because check-structure's
  rule 11 flagged `SandboxEngine.ts` at 651 lines with the handlers inline. The engine is now 547 lines, below the 564
  it had. That split is a fifth code commit beyond the brief's four steps.
- The pan and pinch scale (0.02 m a pixel) and the drag direction (the scene follows the pointer) were not in the
  brief; each is one constant or sign in `engine/look.ts`.

Seen while checking: after a shot is picked, focus stays in the shot menu until a click in the view, so keys go to
the menu; and Base UI hands focus back to the trigger when the popup finishes closing, which undoes a click in the view
made during that close (a 100 ms transition that took seconds under SwiftShader). Asked on the board; recorded in
decisions-web.md, not changed. The README still says "orbit" (line 13); it was outside this brief's files.
