# Task 65: A Save or a New house that the browser sent twice is known as the page's own

**Depends on:** none

**Builder:** Opus: the rule decides when the page says that a file is saved.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

When a connection closes before the API's answer arrives, the browser may send the same Save or New house again by
itself. The first one wrote the file, so the page only hears that the file changed on disk, or that the title is
taken. After this the page knows both as its own.

From the todo `a-write-the-browser-sent-twice-looks-like-somebody-elses`. Task 63 covers an answer that the page knows
was lost, and a status of 500 or more. Here the page never learns that an answer was lost, since it sees only the
second one's 409.

- **Save.** `saveRead` (`apps/web/src/lib/scene-source.ts:222-226`) reads the file after "stale" only when an earlier
  document of this page is unanswered (`unansweredOf`). Else `write` opens the dialog about a change on disk (lines
  192-195), over the page's own text.
- **New house.** `createHouse` (lines 254-263) looks into the file only for an id in `unansweredHouses`. Else it says
  "There is already a scene called ...", at this press and at every later one.

Both were met in the browser run of 2026-12-27, with a proxy that closed a kept-open connection. Nothing is written
over in either case.

## Decisions

All settled. None is open.

- **Save: the page looks into the file once more before it says "changed on disk".** The look goes into `write`, where
  the outcome "stale" ends, whichever way the document was sent. If the file holds exactly the document of this Save,
  compared through `serializeScene` as `saveOver` does, the Save counts as saved.
- **It then ends as after a good answer:** the line "Saved · N bytes", the version that came with that read, and an
  empty list of unanswered documents. N is the length of the text in UTF-8, as the API counts it. Nothing is written a
  second time.
- **The look is in `write` and not in `saveRead`,** because a scene opened from the bundled copy goes through
  `saveUnread` and can be sent twice as well. What the page does today after a lost answer stays, to the number of
  requests.
- **Only the document of this Save counts there.** An earlier one that the page sent is the rule of task 48, which
  runs before it and stays.
- **Anything else gets today's line and dialog:** another text, a file that holds no scene, a file that can't be read.
- **The same text written by somebody else counts as saved too.** The file then holds what the page wants.
- **New house: comparing isn't enough.** An untouched house from an earlier press holds the same text, and it must
  still answer "There is already a scene called ...". The test "no longer knows the house once it was opened"
  (`apps/web/test/scene-source.test.tsx:1172-1186`) holds that. So the API has to tell a second sending from a second
  press.
- **Each press sends a key of its own in the header `Idempotency-Key`,** the known convention for a `POST` that may be
  repeated. `createScene` in `apps/web/src/lib/api.ts` makes it. The browser repeats a request with the same headers,
  and a second press makes a new key.
- **The key comes from `crypto.getRandomValues`.** `crypto.randomUUID` is missing on a page that is served over plain
  http from another address than localhost.
- **The API remembers the last 16 new houses, by key and id, in memory.** The browser repeats at once and a person
  makes one house at a time, so 16 is plenty. The same key and id get the first answer again: 201, the same document,
  the same `x-scene-mtime`. Nothing is written.
- **It remembers from the moment the first one starts,** so a second one that comes while the first still writes waits
  for it. A first one that failed is forgotten, and the second runs by itself.
- **A request without a key is handled as today.** An old page works with a new API, and a new page with an old one.
- **After a restart of the API the memory is gone,** and today's sentence comes. That is no worse than now.
- **CORS needs no change.** The plugin allows the headers that the browser asks for, as
  `apps/api/test/cors.test.ts:54` holds.
- **No word changes and no stored file changes.** A needless dialog and a wrong sentence go away.
- **The API part follows the `code-structure` skill** and `.claude/rules/server.md`: the memory is a file in the
  feature's folder, made once per app, and the header schema is a `z.looseObject`.

## Files you OWN

- `apps/web/src/lib/scene-source.ts`, `apps/web/src/lib/api.ts`, `apps/web/test/scene-source.test.tsx`
- `apps/api/src/features/scenes/routes.ts`, `apps/api/src/features/scenes/schemas.ts`,
  `apps/api/src/features/scenes/repeats.ts` (new)
- `apps/api/test/repeated-post.test.ts` (new), `apps/api/test/cors.test.ts`
- `corpus/wiki/drawing.md` (the point "Not covered" in "What Save does with each answer"),
  `corpus/wiki/decisions-api.md`

## Files you must NOT touch

- `apps/api/src/features/scenes/files.ts`, which task 66 changes
- `apps/api/src/plugins/cors.ts`, `apps/web/src/ui/SceneDialogs.tsx`, `scenes/`

## What to do

1. Give `fakeApi` in `apps/web/test/scene-source.test.tsx` a `PUT` and a `POST` that reach the API twice, where the
   page gets the second answer. Let it know a key as the real API will. See the wrong dialog and the wrong sentence on
   today's code.
2. Add the other cases of Save: a scene opened from the bundled copy, a second sending after an earlier lost answer,
   another scene open by the time of the answer, a next Save that carries the new version. After such a Save an
   earlier unanswered document is no longer the page's own.
3. Add the guards of Save: a hand edit after the second sending, a file that holds no scene, a file that can't be
   read.
4. Write the API's tests on the real app: the same `POST` twice, one after the other and both at once, another key, no
   key, the same key with another id, and a first one that fails.
5. Make the change. Break each rule once and see a test fail.
6. Run it on a copy of the repo: the built API behind a small proxy that passes the first `PUT` and the first `POST`
   on and closes the kept-open connection without an answer, and the built web app in headless Chromium. Count the
   requests at the proxy, to be sure that the browser sent each one twice.
7. Replace the "Not covered" point in `corpus/wiki/drawing.md` with what holds now. The page has 195 lines and the
   lint's limit is 200, so don't make it longer. Add the key to `corpus/wiki/decisions-api.md`.

## Acceptance

- A Save that was sent twice ends with "Saved" and no dialog, and the next Save goes through. With a hand edit in the
  file, the dialog opens and the file keeps the edit.
- A New house that was sent twice opens at the same press. A second press for a house that exists still says "There is
  already a scene called ...".
- The API answers the same `POST` with the same key by the same status, body and `x-scene-mtime`, and the file's bytes
  and time don't change. With another key or none it answers 409 as today.
- In the run on a copy both cases were seen with two requests at the proxy, and the other scene files are byte for
  byte the same.
- The tests that exist today in `apps/web/test/scene-source.test.tsx`, `apps/api/test/api.test.ts` and
  `apps/api/test/replies.test.ts` pass unchanged.
- `npm run check` exits 0. Deploy step: none.
