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

## Outcome (2026-12-25)

Built in the commit ending (brief 56). `components/ui/Menu.tsx` is the new wrapper: `Menu`, `MenuChoice`, `MenuCheckbox` and
`MenuSeparator`. The toolbar's gap is 10 px and none of its text breaks, so only the picker can get narrower. The name
in it is cut at 26 letters, the length of "villa-carpathia.scene.json".

Measured in headless Chromium at 1280 x 800, on a built page with the built API, in DejaVu Sans. "Needs" is the width of the
row with no word broken, "ends at" the right edge of "Render all". The window ends at 1280 and the row's padding is 14:

| Open | Needs, before | Ends at, before | Needs, after | Ends at, after |
| --- | --- | --- | --- | --- |
| elmsgate | 1411 | 1290 | 1221 | 1266 |
| greenhollow | 1432 | 1311 | 1241 | 1266 |
| villa-carpathia | 1459 | 1338 | 1269 | 1266 |
| a drawn house with a name of 64 letters | 1854 | 1733 | 1269 | 1266 |

- Before, "New house" and "Render all" broke in all four. After, no button does, in any of the three views. "Blueprint" is
  the widest choice and needs 1279 with Villa Carpathia.
- With a shot of a long name picked, the picker gives way: 130 px of 182 for Greenhollow with "Approach from the gate". The
  title has the whole name.
- Eight new tests: seven in `view-menu.test.tsx`, one in `no-webgl.test.tsx`. Four older ones find the controls another way
  and hold what they held. All twelve failed on the old code.
- Each rule broken once: the camera hears keys in the menu (1 red), a pick leaves it open (2), a box closes it (2), Context
  can be pressed in a render (1), without its reason (1), the menu opens without WebGL (2), Colliders switches Context
  (3), the button doesn't show the choice (3), the title without the name (1). The widths have no unit test, since the
  test browser lays nothing out: the measurements above are their check, and the old build fails them.
- The keys, against the real camera's position: G, W, A, S, D, Q, E, Shift, Ctrl and Space leave it where it is while the
  menu is open, by mouse or by keyboard. Closed, W and E fly again and G is heard. The arrows go through the five rows
  and around, Home and End jump, Enter picks, Space presses a box, Esc closes and gives focus back to the button. In a
  running render Esc closes the menu and the render goes on.
- Differences from the drawing: none seen in the toolbar and the menu, in both themes. The 3D view behind them has its
  textures, which the drawing's didn't.
- Different from the brief's list of files. `Select.tsx` got `valueClassName`, for the cut. `cameraKeyRules.ts` leaves every key
  pressed in an open menu alone: Shift and Ctrl still flew there, and Space did while no row was highlighted.
- The `Checkbox` wrapper has no user in the app any more, only its tests. It was left in place.
- `npm run check` over this brief, 51 and 54 together: exit 0, 1445 tests in 81 files, the three scene files unchanged.
