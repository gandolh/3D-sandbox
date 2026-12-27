# Task 63: A save or a new house that was written before the error is known as the page's own

**Depends on:** none.

**Builder:** Opus: the rule decides when a save may write over a file.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

Two cases are left where the page takes its own write for somebody else's. After an answer of 500 that came when the
file was already written, the next Save opens the dialog about a change on disk. After a New house whose answer was
lost, the next try says that the title is taken, though this page took it a moment ago.

`send` in `apps/web/src/lib/scene-source.ts:198-205` remembers a document only when no answer came (`unreachable`). A
500 comes back as `refused` and is forgotten. The API can fail after the rename: `PUT` writes the file and then
updates the index and asks for the file's time (`apps/api/src/features/scenes/routes.ts:89-91`). `createHouse` (lines
231-249) remembers nothing, so `exists` always ends in "There is already a scene called ...". Both were read in the
code by the builder of brief 48, and neither was run.

## Decisions

All settled. None is open.

- **A document whose Save was answered with a status of 500 or more joins the list of brief 48.** The file may hold
  it. The list is only used on "changed on disk", where the page reads the file and compares, so a write that never
  happened changes nothing: the dialog opens as today.
- **The page remembers which new houses it sent without a good answer,** by id: no answer, or a status of 500 or more.
  When the API says at the next try that the id exists, the page reads the file. If it holds exactly the house of this
  press, compared through `serializeScene` as `saveOver` does, the house counts as created and the page goes on as
  after a 201.
- **Anything else in the file gets today's sentence,** also when only the title's capitals differ. The page never
  writes over a file here: a house is made by `POST` only, and that refuses an id that exists.
- **An id leaves that memory when its house was opened.** A reload forgets it, as it forgets the list of brief 48.
- **No word changes.** What the page says at the 500 and at the lost answer stays, and the second press ends with
  today's line "... created as ...".
- **Stored data stays as it is:** no file is written in a case where today's code writes none, apart from the Save
  that goes on over the page's own text.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/test/scene-source.test.tsx`
- `corpus/wiki/drawing.md` (the point about a lost answer in "What Save does with each answer")

## Files you must NOT touch

- `apps/api/src`, `apps/web/src/lib/api.ts`, `apps/web/src/ui/SceneDialogs.tsx`

## What to do

1. Show both first. Give the test file's `fakeApi` a `PUT` and a `POST` that are carried out and answered with 500,
   and a `POST` whose answer is lost. See the wrong dialog and the wrong sentence on today's code. For the 500, also
   show with the real app of `apps/api` and an index whose `upsert` throws that the file is written and the answer is 500.
   If that can't be forced, write down why and leave the part about the 500 out.
2. Add the guards: a hand edit after the 500, a 500 without a write, somebody else's house with the same id, the same
   house with a changed title, two lost answers in a row.
3. Make the change and correct the wiki's point.
4. Run it on a copy of the repo with the built API behind a small proxy that passes the first `POST` on and closes the
   connection.

## Acceptance

- After a 500 that came late, the next Save writes and no dialog opens. After a hand edit in between, the dialog opens
  and the file is left alone.
- After a New house with a lost answer, the same press again opens the house. Somebody else's file with that id is
  byte for byte the same afterwards, and the page says that the title is taken.
- In the run on a copy, the other scene files are byte for byte the same before and after.
- The tests that were in `apps/web/test/scene-source.test.tsx` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 63), in `apps/web/src/lib/scene-source.ts`. A Save that was answered with a 500 or more
joins the list of brief 48. A New house that got no answer, or a 500 or more, leaves its id in a second memory. When the
API then says that the id exists, `holdsHouse` reads the file and compares it with the house of this press.

- The late 500 is real. In the real app of `apps/api`, with an index whose `upsert` throws, a `PUT` and a `POST` were both
  answered 500, and both files held what was sent.
- 19 new tests in `apps/web/test/scene-source.test.tsx`, whose `fakeApi` can now fail after it wrote and lose the answer
  to a `POST`. Ten failed on the old code: the wrong dialog after a 500, also in a scene opened from the bundled copy,
  and the wrong sentence at the second press of New house.
- The others guard what stays: a hand edit after the 500, a 500 without a write, somebody else's house, the same house
  with another title, a file that is no scene, a refusal with a 422, a house that was opened from the picker.
- Each rule broken once: a 500 does not join (3 red), every refusal joins (2), a lost answer is forgotten (18), a house
  that was never sent is looked at too (3), any house with that id counts (3), the title alone counts (1), capitals don't
  count (2), a file that can't be read counts (1), opening the house keeps its id (3), opening any scene forgets every
  house (1, by a test that was added when no other one saw it).
- When the page can't read the file after "exists", it says that the title is taken and keeps the id, so the next press
  looks again.
- The run in the browser with a proxy that loses the answer, and the full `npm run check`, come once for tasks 58 to 64,
  after the last of them. Their results are at the end of
  [task 58](58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).

### One lost answer is still taken for somebody else's (found in the browser run, 2026-12-27)

Chromium sends a request again by itself when a connection that was kept open closes before the answer, a `POST` and a
`PUT` too. The first one was carried out, the second one is answered 409, and that is the only answer the page sees. So
it never learns that an answer was lost:

- New house says at the first press, and at every later one, that the title is taken. The file holds the house that the
  page made.
- A Save opens the dialog about a change on disk, with the page's own text in the file. This was so before this brief
  too.

With a new connection for each request, or a proxy that answers with a 5xx, everything above works. The Decisions let the
page look into a file only after a lost answer or a 500, so nothing was added for this case.
