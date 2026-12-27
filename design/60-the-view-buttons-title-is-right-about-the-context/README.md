# Task 60: the View button's title is right about what a render leaves out

The drawing for task 60, approved by the owner on 2026-12-27 with one choice, below. This folder is the record of what
was approved. Nobody edits it later.

The owner chose the shorter sentence, B: "How the viewport draws the scene. Renders follow only Context, the scene
file none of it."

The title is the browser's own, so a normal headless capture never shows it: these were taken from a real Chromium
window on a virtual display. On Windows or in another browser the box looks different. `sketch.patch` has the approved
sentence.

| File | What it shows |
| --- | --- |
| `today.webp` | The View button's title as it was |
| `proposed.webp` | The approved sentence, on one line |
| `proposed-dark.webp` | The approved sentence in the dark theme |
| `rejected-a.webp` | Sentence A, which was not picked: it wraps, and "Context." stands alone on the second line |
| `sketch.patch` | The sketch the proposed pictures were taken from |

## What is new

The hint on the View button says that Context also changes a render. Before, it said that renders ignore everything in
that menu, which is wrong for Context.

## What stays as it is

Everything else on the screen.
