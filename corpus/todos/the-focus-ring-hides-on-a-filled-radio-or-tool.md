---
title: The focus ring hides on a filled radio or tool
created: 2026-12-14
status: promoted
tags: [web, fix]
---

# The focus ring hides on a filled radio or tool

Promoted 2026-12-15 to [task 39](../briefs/todo/39-the-focus-ring-shows-on-a-filled-radio-or-tool.md): the ink colour on the filled item, as Lantern does.

Found on 2026-12-14 while building [task 37](../briefs/done/37-security-updates-zod-and-the-test-tools.md), after house-style 1.8.0's rule 18 took `outline-none` off the theme switch and the plan tools.

The ring is now drawn (`outlineStyle: solid`, 2 px, accent), but both controls set `focus-visible:-outline-offset-2 focus-visible:outline-accent`, so the ring sits inside the control. The checked radio (`data-checked:bg-accent`) and the pressed tool (`data-pressed:bg-accent`) are filled with that same accent, so on them the ring can't be seen.

- **Theme switch** (`apps/web/src/components/ui/RadioGroup.tsx:43`): Tab lands on the checked radio, and the arrow keys check as they move, so the focused radio is always the filled one. Its ring never shows.
- **Plan tools** (`apps/web/src/components/ui/ToggleToolbar.tsx:47`): Tab lands on the pressed tool (no visible ring). The arrow keys move focus without pressing, and an unpressed tool shows the ring.

Shots: `after-theme-radio-tab.png`, `after-plan-tool-tab.png` in [verify/2026-12-14-focus-rings](../verify/2026-12-14-focus-rings/).

A fix to decide: on the filled item, draw the ring in the ink colour (`data-checked:focus-visible:outline-accent-ink`, `data-pressed:focus-visible:outline-accent-ink`), or move it outside with a positive offset as the checkbox and the slider do. Check with Tab in the browser, dark and light.
