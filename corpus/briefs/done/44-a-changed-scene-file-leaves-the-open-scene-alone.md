# Task 44: A changed scene file leaves the open scene alone

**Depends on:** none.

**Builder:** Sonnet: one line, one test and two notes in the docs.

**Before you start:** run `brief-board guide`.

Filed 2026-12-23 by the third improvements sweep over the estate's repos. The code was read again before filing. Line
numbers are from that day.

## Context

With the dev server running, every Save to a scene file empties the editor. So does any other write to a scene file,
and that one takes unsaved edits with it without asking.

`apps/web/src/scenes.ts:1-3` imports the three `scenes/*.scene.json` files, and `apps/web/src/state/store.ts:6`
imports `scenes.ts`. When one of the files changes, Vite replaces `store.ts` in the open page. The new store holds no
document, and nothing opens one again. The scene tree, the inspector and the timeline are empty, the undo history is
gone, the status line says "Loading…", and it stays so until the page is reloaded.

Seen in Chromium against `npm run dev` with the API running, 8 times out of 8:

- five Saves of Greenhollow, each after one edit. The file was written each time.
- two edits by hand to `elmsgate.scene.json` while Greenhollow was open with an unsaved edit. The edit was lost.
- one rewrite of the files with the same bytes, which is what `npm run scenes` does. `npm run check` runs `npm run
  scenes`, so a check in one window empties the editor in another. The unsaved edit was lost.

The question about unsaved edits (brief 41) does not appear, because the page never unloads.

## Decisions

All settled. None is open.

- **`scenes.ts` accepts its own hot update** with `import.meta.hot?.accept()`. A changed scene file then stops at that
  module, and the store and the screens stay as they are. Tried in a copy: after a Save the scene, the undo step and
  "Saved · 59734 bytes" were still there, and a scene file written from outside left the unsaved edit alone. Vite
  still serves the new file afterwards, so a reload shows it.
- **The open scene does not follow the file.** `docs/getting-started.md` already says to reload the page after `npm
  run scenes`. If the file changed since it was opened, the API still refuses the Save and the dialog offers to
  reload.
- **Not Vite's `server.watch.ignored`.** Vite would then keep serving the old file after a reload.

## Files you OWN

- `apps/web/src/scenes.ts`
- `apps/web/test/scenes-hot-update.test.ts` (new)
- `docs/getting-started.md`, `corpus/wiki/drawing.md` (the section "New house, and scenes from the API")

## Files you must NOT touch

- `apps/web/src/state/store.ts`, `apps/web/vite.config.ts`, `scenes/build.ts`

## What to do

1. Write the test first. Start Vite's `createServer` in middleware mode with `configFile: false`, transform
   `/src/scenes.ts`, and expect `isSelfAccepting` to be true for it in the client's module graph. Such a test took
   under a second in a copy, red without the line and green with it.
2. Add the line to `scenes.ts`.
3. Say in the docs that an open page keeps its scene when a file changes, and that a reload shows the new file.
4. Try it once in a browser with `npm run dev` and `npm run api`: edit, Save, edit again, Undo.

## Acceptance

- After a Save under `npm run dev` with the API running, the scene, the selection and the undo history are still
  there, and the status line says "Saved".
- With an unsaved edit open, `npm run scenes` leaves the edit in place.
- After a reload the page shows the file as it is on disk, with the API running and without it.
- The production build is unchanged: `import.meta.hot` is not in the built files.
- `npm run check` exits 0. Deploy step: `solstice`, web only (or `all`), the owner's. Nothing changes for a visitor.

## Outcome (2026-12-24)

Built in the commit ending (brief 44), as written: one line in `scenes.ts`, and a test that starts Vite, reads
`scenes.ts` and expects a change in one of its three scene files to stop there. It was red without the line.

Walked in Chromium on a copy, with the dev server and the API, without WebGL:

| Event | Before | After |
| --- | --- | --- |
| A Save of W-01 at 350 mm | no document, no undo, "Loading…" | the scene, W-01 selected, its undo step, "Saved · 59733 bytes" |
| `elmsgate.scene.json` written with an unsaved edit open | the same, the edit lost | the edit and its undo steps stay |
| `npm run scenes` with an unsaved edit open | the same, the edit lost | the edit stays, and a Save over the rebuilt file is refused as changed on disk |
| A reload after a write from outside | the new file | the new file, with the API and with its requests blocked |

- Edit, Save, edit again, Undo works in one sitting.
- The production build has the same six files, byte for byte, and no `import.meta.hot` in them. The copy had no
  downloaded models, so this compares the app and not the assets.
- The API ran from its built `server.js`, which is what `npm run api` starts, without the watcher.
