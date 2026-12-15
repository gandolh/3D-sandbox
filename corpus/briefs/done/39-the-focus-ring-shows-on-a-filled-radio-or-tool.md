# Task 39: The focus ring shows on a filled radio or tool

**Depends on:** nothing.

**Builder:** Sonnet: two class lists and a check in the browser.

**Before you start:** run `brief-board guide`.

Filed 2026-12-15 from the todo [the-focus-ring-hides-on-a-filled-radio-or-tool](../../todos/the-focus-ring-hides-on-a-filled-radio-or-tool.md).

## Context

Since Task 37 took `outline-none` off the theme switch and the plan tools, their focus ring is drawn (`outlineStyle: solid`, 2 px, accent). But both controls set `focus-visible:-outline-offset-2 focus-visible:outline-accent`, so the ring sits inside the control, and the checked radio (`data-checked:bg-accent`) and the pressed tool (`data-pressed:bg-accent`) are filled with that same accent. On them the ring can't be seen.

- **Theme switch** (`apps/web/src/components/ui/RadioGroup.tsx:43`): Tab lands on the checked radio, and the arrow keys check as they move, so the focused radio is always the filled one. Its ring never shows.
- **Plan tools** (`apps/web/src/components/ui/ToggleToolbar.tsx:47`): Tab lands on the pressed tool, with no visible ring. An unpressed tool shows it.

Shots: `after-theme-radio-tab.png` and `after-plan-tool-tab.png` in [verify/2026-12-14-focus-rings](../../verify/2026-12-14-focus-rings/).

## Decisions

All settled. None is open.

- **On the filled item, draw the ring in the ink colour**: add `data-checked:focus-visible:outline-accent-ink` to the radio and `data-pressed:focus-visible:outline-accent-ink` to the tool. The ring stays inside, at the same width and offset. `accent-ink` is the text colour already drawn on the accent fill (dark ink on amber in the dark theme, white on brown in the light one), so it reads on it by design.
- **Not a ring outside with a positive offset**, as the checkbox and the slider use. Both controls are segmented rows whose items touch (`border-l`, `-ml-px`), so an outside ring would run over the neighbouring item.
- **The same fix Lantern made** for its state picker, a segmented row with a filled pressed item (`data-pressed:focus-visible:outline-(--on-rc)`).
- **Unfilled items keep the accent ring.**

## Files you OWN

- `apps/web/src/components/ui/RadioGroup.tsx`, `apps/web/src/components/ui/ToggleToolbar.tsx`
- `corpus/verify/2026-12-15-filled-focus-rings/` for the new shots
- `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- Everything else, the theme's colours among them

## Acceptance

- In the browser, dark and light: Tab reaches the theme switch's checked radio and the pressed plan tool, and the ring shows on each; `getComputedStyle(el).outlineColor` is the `--color-accent-ink` value. An unfilled tool, reached with the arrow keys, still shows the accent ring. A mouse click shows none.
- Shots of the four cases in `corpus/verify/2026-12-15-filled-focus-rings/`.
- `npm run check` passes.

## Owner steps

- None on its own. It ships with the next deploy.

## Outcome (2026-12-15)

Built in c676a24. All four cases checked in the browser in both themes; the ring on the filled item is `accent-ink`, the unfilled tool keeps `accent`, a click draws none. Shots in [verify/2026-12-15-filled-focus-rings](../../verify/2026-12-15-filled-focus-rings/). `npm run check` passes: 1304 tests in 75 files before and after (no test added: the change is two class names, checked in the browser).
