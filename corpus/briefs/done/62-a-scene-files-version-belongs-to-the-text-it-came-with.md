# Task 62: A hand edit in the moment of a read or a save is not written over

**Depends on:** none.

**Builder:** Opus: a mistake here lets a save write over somebody's edit.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

A scene file that is changed by hand in one short moment can be lost. The page then holds the old text with the
version of the new file, so its next Save looks right to the API and writes over the edit.

`GET /api/scenes/:id` (`apps/api/src/features/scenes/routes.ts:34-39`) reads the file and asks for its time
afterwards. `POST` (lines 62-64) and `PUT` (lines 89-91) have the same gap from the other side: they write the file
and then ask for the time of whatever is there. A change by hand between the two steps gets its own time handed out as
the page's version. The first was read in the code by the builder of brief 48, the second while this brief was
written. Neither was seen to happen.

## Decisions

All settled. None is open.

- **A read takes the time first and the text second.** If the file changes in between, the page holds a version that
  is too old, so its next Save is refused as stale and nothing is lost. A check before and after with a second read
  would only spare a question in a moment that nobody has seen.
- **A write hands out the time of the file it wrote.** `writeAtomically`
  (`apps/api/src/features/scenes/files.ts:75-91`) asks its own open file for the time after the last byte, before the
  rename. A rename keeps it. `writeSceneFile` returns it beside `bytes`.
- **The check in front of a write stays as it is,** with its tolerance of 1 ms.
- **The replies don't change:** same bodies, same header, same statuses.
- **Stored data stays as it is:** a scene file is written only by the request that was sent for it, with the same
  bytes as today. No file is rewritten, touched or given another time at a start or by a read.

## Files you OWN

- `apps/api/src/features/scenes/files.ts`, `apps/api/src/features/scenes/routes.ts`
- a new test file in `apps/api/test`

## Files you must NOT touch

- `apps/api/src/features/scenes/index-db.ts`, `apps/api/src/features/scenes/schemas.ts`, `apps/web`, `scenes/`

## What to do

1. Force the coincidence first. In the new test file, wrap the functions of `node:fs/promises` so that a test can
   change the file by hand right after its text was read, and right after a write was renamed into place. Give the
   change a time that is some seconds later. Then save with the version the API handed out. See the edit get lost on
   today's code, for a read, a `PUT` and a `POST`. If one of them can't be forced, write down why and leave that one
   as it is.
2. Make the two changes.
3. Run the built API on a copy of the scenes folder: read, save, save again.

## Acceptance

- In each of the three tests the Save after the hand edit answers 409 and the edit is still in the file.
- `apps/api/test/api.test.ts` and `apps/api/test/replies.test.ts` pass unchanged.
- On a throwaway folder with three invented scenes, a read and two saves of one leave the other two files byte for
  byte the same, with the same times.
- In the run on a copy, two saves in a row are both answered 200.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 62). In `apps/api/src/features/scenes/files.ts`, `readSceneVersion` takes the file's
time and then its text, and `writeAtomically` asks its own open file for the time after the last byte. The three routes
hand out those times.

- All three coincidences could be forced. `apps/api/test/scene-version.test.ts` wraps `readFile` and `rename`, and changes
  the file by hand right after the API read it, or right after it renamed a new one into place, with a time 5 seconds
  later. On the old code the next Save was answered 200 after a read, a `PUT` and a `POST`, and the edit was gone. Now
  it is answered 409 and the edit is in the file.
- Three more tests guard what stays: the version is the file's time to the digit, two saves in a row are both answered
  200 while the two other scenes keep their bytes and times, and a scene that isn't there is a 404.
- Each rule broken once: a read takes the time after the text (1 red), a write takes it after the rename (2), or before
  its last byte (4), the time is rounded to seconds (4), a missing file is no 404 (3), `PUT` hands out the version it was
  sent (3), the check in front of a write allows 10 seconds (4).
- `apps/api/test/api.test.ts` and `apps/api/test/replies.test.ts` pass unchanged.
- The moment between that check and the rename is as it was. A hand edit that falls into it is still written over.
- The run of the built API on a copy and the full `npm run check` come once for tasks 58 to 64, after the last of them.
  Their results are at the end of [task 58](58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).
