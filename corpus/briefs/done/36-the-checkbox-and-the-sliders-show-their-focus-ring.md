# Task 36: The checkbox and the sliders show their focus ring

**Depends on:** nothing.

**Builder:** Sonnet: three class lists and a check in the browser.

**Before you start:** run `brief-board guide`.

## Context

Someone using the keyboard sees no ring on the sandbox's checkboxes and sliders. The classes ask for one, but `outline-none` beside them keeps it invisible. Taking that one class away brings the ring back.

## Why it happens (compiled and checked 2026-12-12, Tailwind 4.3)

`outline-none` sets `--tw-outline-style: none`, and `focus-visible:outline-2` draws with that variable, so the outline is 2 px wide and its style is still `none`. **`outline-hidden` does the same**, so it is not the fix, though an earlier note in this repo said so.

- `apps/web/src/components/ui/Checkbox.tsx:22`
- `apps/web/src/components/ui/Slider.tsx:32` (the scrub bar, which also fades in on focus) and `:33`

## Decisions

All settled. None is open.

- **Delete `outline-none`** from those three class lists. The browser draws no outline without `:focus-visible`, so a mouse click still shows none.
- **The ring keeps its drawn look**: same width, offset and colour classes.
- **Leave every other `outline-none` alone.** Popups, list items (they highlight) and the 3D view are right as they are.

## Files you OWN

- The two files above
- `corpus/todos/some-focus-rings-never-show.md`, `corpus/wiki/status.md`, `corpus/log.md`

## Files you must NOT touch

- Everything else

## Acceptance

- In the browser: Tab reaches a checkbox, a slider and the scrub bar, the ring shows, and `getComputedStyle(el).outlineStyle` is `solid`. A mouse click shows none.
- `npm run check` passes.

## Owner steps

- None on its own. It ships with the next deploy.

## Outcome (2026-12-14)

Built in 61fe078, with one change beyond the brief.

- **The checkbox** needed only the deletion. Under Tab its `outlineStyle` went from `none` (2 px wide) to `solid`.
- **The two slider thumbs needed more.** Base UI 1.9.0's `Slider.Thumb` is a `<div>` around a hidden
  `<input type="range">`, and focus lands on the input, so the thumb never matches `:focus-visible`. Before the change
  their `focus-visible:` classes never applied, `outline-none` included: the outline stayed at the browser default
  (`none`, 3 px), and the scrub stayed at opacity 0. Deleting `outline-none` changed nothing there. Their five classes now
  use `has-focus-visible:` (the base-ui skill's swap for `:has(input:focus-visible)`), with the same width, offset and
  colour.
- **Checked in Chromium** against the dev app: Tab onto Context, Colliders, the animation slider and the solar scrub
  gives `solid`, 2 px, the accent colour, and the scrub fades in. A mouse click on each gives `none`, and the scrub
  stays hidden. Shots in [verify/2026-12-14-focus-rings](../../verify/2026-12-14-focus-rings/).
- `npm run check` passes (run at the end of tasks 36 and 37).
- brief-board was not updated: the `brief-board` command is not installed in this cloud session.
