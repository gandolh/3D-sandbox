# Task 47: a browser without WebGL is told so

The drawing for task 47, approved by the owner on 2026-12-23 as drawn. This folder is the record of what was approved.
Nobody edits it later.

The pictures are captures of the app built from a copy of the repo, in a Chromium with its 3D turned off, at 1280 x 800
and twice the size, in the dark theme, with Greenhollow open. The approved picture comes from a short patch in the
copy: the sentence and the dimmed controls.

| File | What it shows |
| --- | --- |
| `today-1280.webp` | The editor as it was without WebGL: an empty page in the `chrome` colour, with no toolbar, tree or inspector |
| `proposed-1280.webp` | The editor as approved: the sentence in the middle of the 3D area, Keys in that area's corner, six toolbar controls dimmed, and the scene tree, the inspector and the timeline as they are with WebGL |

## What the owner decided

- The sentence, as drawn: "This browser cannot draw the 3D view, but the plan, the scene tree and the inspector still
  work."

## What the drawing does not show

Play and the model sizes without a 3D view: they are part of the task and were not built for the drawing. The words a
dimmed control shows on hover. A phone: the app has no phone layout.

## What looks as it does today

The toolbar, the scene tree, the inspector and the timeline. "Render all" is cut off at the right edge at 1280 px, as
it is with WebGL.
