# Task 57: The status page says what software rendering does

**Depends on:** none.

**Builder:** Sonnet: two paragraphs of one wiki page.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The status page says twice that a browser without a graphics chip never gets the path tracer to run, because its
shader compile
doesn't finish. It does finish, very slowly. A builder who believes the page skips a check that can be made.

`corpus/wiki/status.md:123-127` says "Nothing in this repo can path-trace on the current machine", and lines 173-176
say it again.
Three runs say otherwise:

- `corpus/wiki/running-on-a-gpu.md:20`: 0.22 samples in 74 seconds on SwiftShader.
- Brief 47: the overlay reached 0.333 of 256 samples in a headless browser.
- Brief 46: a render of 64 x 36 pixels and 2 samples ended and downloaded its image. After a few samples the browser
  stopped
  drawing frames, so no long render was seen.

## Decisions

All settled. None is open.

- **The page says what was seen:** in software the path tracer starts, a tiny render ends, and a real one doesn't.
- **It says what that is good for:** starting, cancelling and the size of the canvas can be checked in a headless
  browser. Times
  and full renders need the graphics chip, by the flags in `corpus/wiki/running-on-a-gpu.md`.
- **The paragraph at line 123 keeps its date and its place** in the story of the audit, and gets the correction beside
  it.

## Files you OWN

- `corpus/wiki/status.md`

## Files you must NOT touch

- `corpus/wiki/running-on-a-gpu.md`, `corpus/wiki/render-performance.md`

## What to do

1. Read the outcomes of briefs 46 and 47 in `corpus/briefs/done`, then change the two places and the page's `updated`
   date.

## Acceptance

- The page nowhere says that the shader compile doesn't finish, and each number in it is in one of the three places
  above.
- `bash corpus/lint.sh` exits 0.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 57). Only `corpus/wiki/status.md` changed, in the two places. The paragraph in the
story of the audit stays where it was and says what it used to claim, with the three runs beside it. The bullet under
"Open" says what a headless browser is good for and what needs the graphics chip.

- The numbers come from the three places the brief names: 0.22 samples in 74 seconds, 0.333 of 256 samples, 64 x 36
  pixels and 2 samples. The outcome of brief 47 has no sample count; its 0.333 is written in this brief and in the todo
  it came from.
- Seen again on the same day, in the run for brief 52: in a headless browser a render started and was cancelled.
