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
