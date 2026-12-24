---
title: The toolbar's last button is cut off at 1280 px
created: 2026-12-23
status: promoted
tags: [web, fix]
---

Promoted on 2026-12-24 to [task 55](../briefs/todo/55-drop-to-floor-stands-on-the-finish-and-the-rug.md), [task
56](../briefs/blocked/56-the-toolbar-fits-a-1280-px-window.md) (waits for its drawing) and [task
57](../briefs/todo/57-the-status-page-says-what-software-rendering-does.md).

**What happens.** In a window 1280 px wide the toolbar is wider than the window. Its last button, "Render all", is cut
off at the right edge: three lines of it show, "all", "~5" and "mi". It is in every 1280 px picture of
2026-12-23: the two in `corpus/verify/2026-12-23-no-webgl/`, and `today-1280.webp` and `proposed-1280.webp` in
`design/47-a-browser-without-webgl-is-told-so/`. So it is older than task 47, and a browser with WebGL shows it too.

**To settle.** Since which change the toolbar no longer fits, what gives way at this width (the labels, a second row,
or a menu for the render buttons), and the narrowest window the editor is meant for. It changes how the toolbar looks,
so it is drawn first.

## Two smaller things from the same walk

Seen by the builder of task 47 on 2026-12-23, neither looked into.

- **Drop to floor may leave a model 1 cm inside the floor finish.** `stove-hearth`, raised to 1.5 m and dropped, came
  to rest at Y 0. The scene file has it at 0.01, on the finish.
- **The status page says a software browser never finishes the path tracer's shader compile**
  ([status.md](../wiki/status.md), twice). In a headless browser that draws in software the render overlay reached
  0.333 of 256 samples, so the compile did finish there, very slowly. One run; the two lines want a second look
  before they change.
