# Task 56: The toolbar fits a 1280 px window

**Drawing:** design/56-the-toolbar-fits-a-1280-px-window/, approved 2026-12-25. Where a number here and the drawing
differ, the drawing wins.

**Depends on:** none.

**Builder:** Opus: a layout call that moves two controls, with the tests and the no-WebGL state that name them.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

In a window 1280 px wide the toolbar is wider than the window. Its last button, "Render all", is cut off at the right
edge, and
"New house" breaks over two lines.

`corpus/wiki/status.md:168-170` has the numbers: 1261 to 1310 px before the View menu of 2026-11-30, 1377 to 1425 px
with it. At
1440 px everything fits. The toolbar is one row that never wraps (`apps/web/src/ui/Toolbar.tsx:91`), and every picture
of the app at
1280 x 800 in `corpus/verify/2026-12-23-no-webgl/` shows the cut.

## To draw first

The toolbar at 1280 px in both themes, today and proposed, with Villa Carpathia open, whose file name is the longest:

- **Context and Colliders move into the View menu,** and the menu holds all that says how the 3D view is drawn:
  Current, No roofs and Blueprint as one choice, a line, then the two boxes. Measured while drawing (2026-12-24, system
  fonts): that alone leaves the row 11 px too wide with Villa Carpathia open, so its two buttons would still break.
- **The gaps between the controls go from 12 to 10 px,** and no button breaks its words.
- The menu open, and the button with "View" and the current choice on it, as it looks today.
- The menu during a render (Context is off) and in a browser without WebGL (the whole button is off).
- A drawn house with a very long file name: the picker cuts the name, and its title gives it whole.

What it costs: Context and Colliders need one press more.

## Decisions

All settled. None is open.

- **The narrowest window the editor is meant for is 1280 px.** The app's pictures and drawings are made at 1280 x 800,
  and there
  is no phone layout.
- **The same toolbar at every width.** A control that moves when the window changes is hard to find.
- **These two give way, not the others.** The theme, Undo, Save and the render buttons are pressed more or need to be
  seen. The
  estimate on "Render all" says in advance that it takes an hour.
- **The View choice stays a dropdown,** as the owner asked for it (`corpus/wiki/decisions-web.md`, "The View menu").
  Its rows are
  the choices of today with the same words.
- **What each control does, its title and its kept value don't change.** `solstice.viewMode` keeps its key.
- **The picker's name is cut at the width of the longest bundled name,** and the picker is the one control that gets
  narrower when the row is short of room.
- **The app draws in the system's font** (the two fonts it names aren't in the build), so the row is measured with the
  widest one at hand, DejaVu Sans.

## Files you OWN

- `apps/web/src/ui/Toolbar.tsx`, a new wrapper for the menu in `apps/web/src/components/ui`
- `apps/web/test/view-menu.test.tsx`, `apps/web/test/no-webgl.test.tsx` (how each finds the three controls)
- `corpus/wiki/status.md` (its line under "Open"), `corpus/wiki/architecture.md` (the count of controls that are off)

## Files you must NOT touch

- `apps/web/src/engine/`, `apps/web/src/state/store.ts`, `apps/web/src/components/ui/ThemeSwitch.tsx`
- `corpus/wiki/decisions-web.md` has 200 body lines, the lint's limit: change its lines about the View menu, and add
  none

## What to do

1. Measure the row at 1280 px for each bundled scene, and for a drawn house with a name of 64 letters.
2. Build the menu by the base-ui rules of the repo's house style, then move the two boxes.
3. Change the tests that look for the three controls. What each test holds stays: the choice is kept, a render ignores
   it, and
   without WebGL the controls are off with their reason.
4. Measure again, and take the pictures.

## Acceptance

- The built page or window is captured beside the pictures in `design/56-the-toolbar-fits-a-1280-px-window/`, and the
  outcome names every difference.
- At 1280 x 800 the toolbar isn't wider than the window for the three bundled scenes and the long name, no button
  breaks over
  two lines, and "Render all" is whole. The numbers before and after are in the outcome.
- The pictures look like the approved drawing in both themes.
- The menu opens, moves and closes with the keyboard, and G and the camera keys do nothing while it is open.
- `npm run check` exits 0.
