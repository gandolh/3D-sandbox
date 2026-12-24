---
title: Three things seen around a render
created: 2026-12-24
status: promoted
tags: [web, render, fix]
---

Promoted on 2026-12-24 to [task 52](../briefs/todo/52-the-footer-says-a-cancelled-render-was-cancelled.md), [task
53](../briefs/todo/53-a-cancelled-render-gives-the-view-back-at-once.md) and [task
54](../briefs/blocked/54-the-words-shown-during-a-render-are-right.md) (waits for its drawing).

Seen by the builder of task 46 in a browser with software WebGL. None of them was changed.

**1. The overlay shows parts of a sample.** It reads "2.889 / 2,000 samples" (`apps/web/src/ui/RenderOverlay.tsx`).
The path tracer counts tiles, so the number has a fraction. A whole number, rounded down, says the same to a person.

**2. After a cancel the footer still says "Loading the renderer…".** Seen in a picture taken after Cancel
(`apps/web/src/ui/Viewport.tsx`, where a render is asked for). The line should go when the render ends, in any way.

**3. A render cancelled while its scene is still being prepared keeps the canvas.** Until that preparation ends, the
3D view is drawn at the render's size and stretched to the window. It was so before task 46 too, and the wiki page on
render performance says it.

**Not checked by task 46:** a full-size render, "Render all", a real graphics chip, and a failed render or a queue in a
browser. The software renderer stops drawing frames a few samples in, so nothing long was watched.
