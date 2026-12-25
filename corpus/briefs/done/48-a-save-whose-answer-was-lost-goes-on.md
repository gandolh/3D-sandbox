# Task 48: A Save whose answer was lost goes on the next time

**Depends on:** none.

**Builder:** Opus: it decides when a file on disk may be written over, and a wrong answer loses somebody's edits.

**Before you start:** run `brief-board guide`.

Filed 2026-12-24 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

When the API writes the scene file and its answer never reaches the page, the next Save says "The file changed on
disk". The
only change is the page's own write. The highlighted button in that dialog is "Reload from disk", which drops every
edit made
since.

`write` (`apps/web/src/lib/scene-source.ts:126-172`) treats a request that failed and a 502, 503 or 504 as a stopped
API: it
downloads the file and keeps the version it had. If the file was written all the same, that version is old, and the
API
refuses the next Save with a 409 (`apps/api/src/features/scenes/files.ts`, in `writeSceneFile`). A scene that was
opened from
the bundled copy meets the same fault in `saveUnread` (`apps/web/src/lib/scene-source.ts:175-184`), which compares the
file
with the opened scene only. Read in the code by the builder of brief 45 and again for this one, not run.

## Decisions

All settled. None is open.

- **The page remembers each document it sent and got no answer for,** next to `lastSave` in the same file and tied to
  the
  scene's `loadId`. An answered Save and a newly opened scene clear that list.
- **On "changed on disk" with such a list, the page reads the file before it says anything.** If the file holds one of
  the
  documents on the list, compared through `serializeScene` as `saveUnread` does, the change is the page's own. Save
goes on
  with the version that was just read.
- **Anything else in the file is somebody else's change.** The dialog opens as today and nothing is written.
- **`saveUnread` compares with the list too,** with the same small function, so there is one rule.
- **The version check stays in front of every write.** A write that lands late, between the read and the next PUT, is
  refused
  as today, and the Save after that goes on.
- **A Save that is answered costs no extra request.**
- **What the page says and downloads when the answer is lost stays as it is.**
- **Stored data stays as it is:** only the scene file of the pressed Save is written, and only over content this page
  sent or
  opened.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/test/scene-source.test.tsx`
- `corpus/wiki/drawing.md` (the list "What Save does with each answer")

## Files you must NOT touch

- `apps/api`, `apps/web/src/lib/api.ts`, `apps/web/src/state/store.ts`, `apps/web/src/ui/SceneDialogs.tsx`

## What to do

1. Give the test file's `fakeApi` a PUT that is carried out and whose answer is lost, once as a failed request and
   once as a
   502. Write the tests and see them fail: a Save after a lost answer, with and without an edit in between; two lost
        answers
   in a row; a lost answer for a scene opened from the bundled copy; a lost answer and then a change by hand.
2. Make the change.
3. Add one line to the wiki's list.
4. Try it on a copy of the repo with the built API behind a small proxy that passes the first PUT on and closes the
   connection before the answer.

## Acceptance

- After a lost answer the next Save writes, the status line says "Saved", and no dialog opens.
- A file changed by hand after the lost answer is left alone and the dialog opens, as today.
- In the run on a copy, the other scene files are byte for byte the same before and after.
- The tests that were in `apps/web/test/scene-source.test.tsx` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-25)

Built in the commit ending (brief 48), in `apps/web/src/lib/scene-source.ts`. `unanswered` holds the documents of the
open scene that were sent and got no answer. `saveOver` is the one rule for a file whose version the page doesn't know:
read it, compare it with the page's own documents, write with the version just read or open the dialog.

- Tests: 18 new ones in `scene-source.test.tsx`, which render the whole editor and read its footer. Against the old code
  12 of them failed. The other six guard what must not change. Then each rule was broken once, and each break turned at
  least one test red: only the last lost document is kept (1), an answered Save doesn't clear the list (1), a refused
  Save clears it (10), it outlives its scene (1), `saveUnread` ignores it (3), any content counts as the page's own (4),
  no version on the write after the read (7), the opened scene counts too (1), every Save reads first (1), an unreadable
  file is written over (3).
- What was tried to lose an edit made by hand, in the tests: an edit on top of what the page had written, before the
  Save and between the read and the write; the opened scene put back by hand; a file that no longer parses; the lost
  document put back by hand after an answered Save, and after the scene was opened again. Each one opens the dialog and
  leaves the file alone, also when Save is pressed again.
- Run on a copy in headless Chromium, with the built API behind a proxy that passes a PUT on and closes the connection:

| Step | Requests | Footer |
| --- | --- | --- |
| Answer lost | PUT 502 | The API is not answering. Downloaded instead |
| Save | PUT 409, GET 200, PUT 200 | Saved · 59733 bytes |
| Three answers lost, two of them refusals, a request that fails, then Save | PUT 409, GET 200, PUT 200 | Saved · 59732 bytes |
| Answer lost, title changed by hand, Save, Save again | PUT 409, GET 200 | Not saved. … changed on disk since it was opened |
| Bundled copy, answer lost, edit, Save | GET 200, PUT 200 | Saved · 59733 bytes |
| Bundled copy, answer lost, title changed by hand, Save | GET 200 | Not saved. … changed on disk since it was opened |

- A Save that is refused keeps the list, so the one after a late write goes on. Only a Save that was written and a newly
  opened scene clear it.
- Left, read in the code and not run:
  - The API reads the file and then asks for its time. An edit by hand between those two gets the old content with the
    new version, and the next Save writes over it. That is a moment within one request.
  - An API on another origin doesn't expose the version header, so the page reads before every write and sends no
    version with it. It was so before.
  - A 500 that comes after the file was written is an answer, so the next Save opens the dialog.
