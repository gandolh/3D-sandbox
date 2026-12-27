# Task 64: A page on another address than the API can save, with the file's version

**Depends on:** none.

**Builder:** Sonnet: two options of one plugin and a run in a browser.

**Before you start:** run `brief-board guide`.

Filed 2026-12-27 from this repo's open todos, which the owner had read and asked to be built: stored data stays as it
is, and nothing a person sees changes without an approved drawing. The code was read again before filing. Line numbers
are from that day.

## Context

The web app can be built to talk to an API on another address, with `SOLSTICE_API_BASE`. Such a page never sees a
scene file's version, and by the plugin's defaults its browser isn't allowed to send a Save at all.

`apps/api/src/plugins/cors.ts:10` gives `@fastify/cors` only the list of origins. Two defaults of its version 11.3.0
then hold: the allowed methods are `GET,HEAD,POST`, and no header is exposed. So the check that the browser sends
before a `PUT` is answered without `PUT`, and `mtimeOf` (`apps/web/src/lib/api.ts:49-53`) reads no `x-scene-mtime`.
The builder of brief 48 found the missing header. The missing method was read in the plugin's code while this brief
was written. Neither was run. The normal way in, `npm run dev`, goes through Vite's proxy and has neither fault.

## Decisions

All settled. None is open.

- **The methods are `GET`, `HEAD`, `POST` and `PUT`,** what the web app sends. `DELETE` stays out: no page uses it.
- **`x-scene-mtime` is exposed,** and no other header.
- **The list of allowed origins doesn't change,** and neither does its default. A page that isn't on it is refused as
  today.
- **Stored data stays as it is:** no route changes, and a write from such a page now carries the version, so it is
  checked like every other.

## Files you OWN

- `apps/api/src/plugins/cors.ts`, and a new test file in `apps/api/test`
- `corpus/wiki/decisions-api.md` (one line)

## Files you must NOT touch

- `apps/api/src/features/`, `apps/api/src/config.ts`, `apps/web/src`

## What to do

1. Show it first: build the web app on a copy with `SOLSTICE_API_BASE` set to the API's own address on another port,
   serve it from an allowed origin, open a drawn scene, change a title and press Save. Write down the requests and the
   footer.
2. Test the answer to the browser's check for a `PUT`, the exposed header on a read and on a save, that `DELETE` isn't
   named, and that a foreign origin gets none of it.
3. Make the change and do step 1 again.

## Acceptance

- In the browser run, before: the Save fails and the footer says what it says today for a stopped API. After: one
  `PUT` with `x-scene-mtime` on it, no read in front of it, and the footer says "Saved".
- In the same run a file changed by hand between opening and Save opens the dialog, and the file is left alone. The
  other files of the copy are byte for byte the same.
- The tests under "the cross-origin boundary" in `apps/api/test/api.test.ts` pass unchanged.
- `npm run check` exits 0.

## Outcome (2026-12-27)

Built in the commit ending (brief 64). `apps/api/src/plugins/cors.ts` names the four methods and exposes `x-scene-mtime`.

- Three tests in `apps/api/test/cors.test.ts`. Two failed on the old code: the answer to the browser's check named `GET`,
  `HEAD` and `POST` only, and nothing exposed the version, neither on a read nor on a save. The third guards what stays,
  an address that isn't on the list is named in no answer.
- Each rule broken once, one test red each time: `PUT` left out, `DELETE` named too, the version not exposed, another
  header exposed, every origin let in.
- A page that isn't on the list still sees the names of the methods and of the header in the answers, as it saw the
  methods before. Without `access-control-allow-origin` its browser refuses the read and the Save all the same.
- The tests under "the cross-origin boundary" in `apps/api/test/api.test.ts` pass unchanged.
- The run in the browser, on the old and the new code, and the full `npm run check` come once for tasks 58 to 64, after
  the last of them. Their results are at the end of
  [task 58](58-a-finished-render-leaves-nothing-on-the-graphics-chip.md).
