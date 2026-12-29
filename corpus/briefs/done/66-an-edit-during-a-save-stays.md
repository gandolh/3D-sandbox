# Task 66: A hand edit made while the API writes the new file is not written over

**Depends on:** task 65, which changes the same route. It also makes the page know a Save that was sent twice, and
this change refuses the second one more often.

**Builder:** Sonnet: one more look at a file's time before a rename, with its tests.

**Before you start:** run `brief-board guide`.

Filed 2026-12-29 from the open todos of this project, after each was read again in the code. Line numbers are from
that day.

## Context

The API checks that a scene file hasn't changed, writes the new text beside it and then puts that in its place. An
edit made by hand while the new text is written is lost without a word. After this the API looks again just before it
swaps the files, and refuses.

From the todo `a-write-the-browser-sent-twice-looks-like-somebody-elses`, its last paragraph. `writeSceneFile`
compares the file's time at `apps/api/src/features/scenes/files.ts:79-83`. Then `writeAtomically` opens a temporary
file, writes it, syncs it to the disk and renames it over the scene (lines 90-109). Whatever happened to the scene
since line 83 is gone.

A new house has the same gap. `POST` looks for a file with its id (`apps/api/src/features/scenes/routes.ts:59`), and
the same rename then replaces a file that was put there meanwhile. Read in the code, not run. Task 62 kept this check
as it was, as the limit of its own work.

## Decisions

All settled. None is open.

- **The check runs twice: where it is today, and right before the `rename`.** The first one saves writing a file that
  would be refused anyway. The second one closes the gap down to a single system call, which no file system closes for
  a rename.
- **The second check refuses as the first one does:** 409 `stale` when the time differs by more than 1 ms, 404 when
  the file is gone. So a file that was deleted by hand isn't made again. The page has its line for each of the two.
- **A new house gets the second look too.** When a file with its id is there by then, the answer is 409 `exists` with
  today's body. The error is a class in `apps/api/src/features/scenes/errors.ts`, whose code is already in the table
  of `apps/api/src/lib/api-error.ts`.
- **The route's first look at line 59 throws the same class,** so one place words the sentence. The 409 then leaves
  the route's `response` schemas, since `.claude/rules/server.md` lists only the statuses that a handler sends itself.
  The body stays the same to the byte, which `apps/api/test/replies.test.ts` holds.
- **No hard link in place of the rename for a new house.** It would close the last gap there, but not every file
  system has hard links.
- **A `PUT` without a version writes as today.** It has nothing to compare with.
- **A refused write leaves no temporary file behind.**
- **No word changes, and the scene files keep their form.**

## Files you OWN

- `apps/api/src/features/scenes/files.ts`, `apps/api/src/features/scenes/errors.ts`,
  `apps/api/src/features/scenes/routes.ts`
- `apps/api/test/scene-version.test.ts`
- `corpus/wiki/decisions-api.md` (the paragraph "A file's version belongs to its text" and the one on schemas)

## Files you must NOT touch

- `apps/web/`, `apps/api/src/plugins/errors.ts`, `apps/api/src/lib/api-error.ts`, `scenes/`

## What to do

1. Give `between` in `apps/api/test/scene-version.test.ts` a third moment, after the temporary file was opened. The
   mock of `open` is already there.
2. Write the tests: an edit by hand in that moment, a file deleted in that moment, and a new house whose file was put
   there in that moment. See all three fail on today's code.
3. Make the change. Take each of the two checks out once and see a test fail.
4. Add a sentence on the second look to the wiki, and correct its paragraph on schemas, which names the 409 of `POST`.

## Acceptance

- After an edit in that moment a `PUT` with a version answers 409 `stale`, and the file holds the edit byte for byte.
- After a delete in that moment it answers 404, and no file is there.
- After a file was put there in that moment a `POST` answers 409 `exists`, and that file is byte for byte the same.
- In all three cases no temporary file is left in the folder, and the other scene files keep their bytes and their
  times.
- The tests that exist today in `apps/api/test/` pass unchanged.
- `npm run check` exits 0. Deploy step: none.

## Outcome (2026-12-29)

Built in the commit ending (brief 66), in `apps/api/src/features/scenes/files.ts`. `writeSceneFile` is told what has to be in
the place of its file: the version the page knows, or no file for a new house. It looks before it writes the new text, and
`writeAtomically` looks again when only the rename is left. A refusal there removes the temporary file, on the path that
a failed rename already took.

- The third moment in `apps/api/test/scene-version.test.ts` comes right after the temporary file was opened. On the old
  code all three cases failed: the `PUT` was answered 200 over the edit and over the deleted file, and the `POST` 201 over
  the file that was put there. Now they are answered 409 `stale`, 404 and 409 `exists`.
- Each of the three compares the whole folder with what it held right after the change by hand, names, texts and times,
  so a temporary file that stays or another scene that is touched fails the test too.
- Two more tests guard what stays: a version that is too old from the start opens no temporary file, and a `PUT` without a
  version writes over the edit.
- The route's first look throws `SceneExistsError`, the same class. The 409 had already left the `response` schemas with
  [task 65](65-a-write-sent-twice-is-the-pages-own.md), whose memory needs the failure to be thrown.
- The two looks were not taken out one by one. The first is held by the test on the temporary file, the second by the three
  that failed first.
- The tests that were in `apps/api/test/` pass unchanged. In `scene-version.test.ts` only the mock and its reset grew.

### The run on a copy, for tasks 65 and 66

The built API and the built web app on a copy of the repo, in headless Chromium without WebGL, behind a proxy that passed
the next `PUT` or `POST` on and closed the kept-open connection when the API had answered.

- **Save:** two `PUT`s with the same version at the proxy, answered 200 and 409, then one read. The footer said "Saved ·
  59733 bytes" and no dialog opened. The next Save was one `PUT` with the new version, answered 200.
- **New house:** two `POST`s with the same key, both answered 201 with the same version. The house opened at that press. The
  same title again was one `POST` with another key, answered 409, and the sentence "There is already a scene called
  test-cottage. Choose another title." The house's file kept its bytes and its time.
- **Save, sent twice, and a hand edit right after the second one:** the dialog "The file changed on disk" opened, and the
  file held the edit byte for byte.
- The two other scene files kept their bytes and their times.
