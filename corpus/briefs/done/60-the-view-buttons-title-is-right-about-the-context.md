# Task 60: The View button's title is right about what a render leaves out

**Drawing:** design/60-the-view-buttons-title-is-right-about-the-context/, approved 2026-12-27. The owner chose the
shorter sentence, B: "How the viewport draws the scene. Renders follow only Context, the scene file none of it." Where
a number here and the drawing differ, the drawing wins.

**Depends on:** none.

**Builder:** Sonnet: one sentence and its test.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The View button's title says "Renders and the scene file ignore it." For the box Context in that menu this is wrong:
with Context off, a render has no context either. Somebody who switches it off for a clear view gets an image without
the neighbourhood after an hour of rendering.

The sentence is in `apps/web/src/ui/Toolbar.tsx:146`. Context sits in that menu since brief 56. Read in the code, not
run: the box sets `showContext`, `apps/web/src/ui/Viewport.tsx:316` builds the scene again without the context, and
`buildRenderScene` (`apps/web/src/engine/SandboxEngine.ts:411-413`) copies the scene as it is built. The view choices
(Current, No roofs, Blueprint) and Colliders are really ignored by a render, and the scene file ignores all of them.

## To draw first

The toolbar at 1280 x 800 with the pointer on the View button and its title showing, in both themes, today and
proposed.

- Today: "How the viewport draws the scene. Renders and the scene file ignore it."
- Proposed, and approved: "How the viewport draws the scene. Renders follow only Context, the scene file none of it."
- Drawn beside it and not picked, because it wraps and leaves "Context." alone on a second line: "How the viewport
  draws the scene. The scene file ignores it, and so do renders, except for Context."

Nothing else on the screen changes.

## Decisions

All settled. None is open.

- **The words follow the app, not the other way round.** A render without context is useful, and Context is off during
  a render so that it can't change in the middle.
- **The button without WebGL keeps its reason as its title,** as today.

## Files you OWN

- `apps/web/src/ui/Toolbar.tsx` (the title only), `apps/web/test/view-menu.test.tsx`
- `corpus/wiki/decisions-web.md` (the sentence "Renders ignore it" in "The View menu"; add no line, the page is at the
  lint's limit)

## Files you must NOT touch

- `apps/web/src/engine/`, `apps/web/src/state/store.ts`

## What to do

1. Show that a render follows Context: in headless Chromium with software WebGL, one tiny render of a bundled scene
   with Context on and one with it off, from the same camera, with trees or masses in view. If both images show the
   context, stop, write it down and change nothing.
2. Change the title and the wiki's sentence, and test the title.

## Acceptance

- The built page or picture is captured beside the pictures in
  `design/60-the-view-buttons-title-is-right-about-the-context/`, and the outcome names every difference.
- The two images of step 1 are looked at and named in the outcome: one with the context, one without.
- A capture of the title in both themes looks like the approved drawing. A headless capture never shows a title: it
  needs a real window, such as Chromium on a virtual display.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 60). The View button's title is the approved sentence B, word for word, and
`corpus/wiki/decisions-web.md` says "Renders follow only Context" in "The View menu", on as many lines as before.

- **Step 1 was run for the drawing and not again.** The pair is Greenhollow from one camera, 320 x 180 with 3 samples. With
  Context on, the image has the three neighbouring houses, the road and the pale wall beside the pergola. With it off, all
  of them are gone, and the hedge, the blue wall, the pergola's posts and the bench stay. The claim holds.
- **One new test** in `apps/web/test/view-menu.test.tsx` reads the button's title. It failed on the old sentence.
- **Each rule broken once,** each time one red test: the old sentence and sentence A (the new test), no reason on the
  button without WebGL (`apps/web/test/no-webgl.test.tsx`), and Context left on during a render (`view-menu.test.tsx`).
- **The built page beside the drawing.** The web app that the check built, at 1280 x 800 in a Chromium window on a virtual
  display, with the pointer on the button, in both themes. The title is one line and sits where the drawing has it. No
  difference can be seen: over the whole page no colour value is more than 3 of 255 away from the drawing's picture.
  Against the picture of today only the title's box differs by more.
- `npm run check`: exit 0, 1484 tests in 85 files.
