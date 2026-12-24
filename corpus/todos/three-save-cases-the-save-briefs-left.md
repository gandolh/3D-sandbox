---
title: Three save cases that tasks 44 and 45 left
created: 2026-12-24
status: promoted
tags: [web, api, fix]
---

Promoted on 2026-12-24 to [task 48](../briefs/todo/48-a-save-whose-answer-was-lost-goes-on.md), [task
49](../briefs/todo/49-a-refused-save-says-so-while-its-scene-is-open.md), [task
50](../briefs/todo/50-a-bundled-scene-says-when-its-file-could-not-be-read.md) and [task
51](../briefs/blocked/51-a-scene-file-that-cannot-be-read-stays-in-the-picker.md) (waits for its drawing).

Read in the code by the builder of tasks 44 and 45, none of them run.

**1. A save whose answer is lost reads as a conflict the next time.** When the API writes the file and the answer
never reaches the page, the page keeps the version it had (`write` in `apps/web/src/lib/scene-source.ts`). The next
Save sends that old version, and the API refuses it as changed on disk, though the only change is the page's own
write. To settle: whether the page reads the file after an answer that never came and goes on when the file holds
what it sent.

**2. A file that holds no valid scene is not in the API's list.** `reindex` in
`apps/api/src/features/scenes/index-db.ts` leaves such a file out and reports it as failed. For a bundled scene the
page then finds no entry, and "Reload from disk" opens the bundled copy without a word about the file. The file
stays untouched. To settle: whether the list names such a file with its fault, so the page can say that the file
on disk can't be read.

**3. A waiting save with errors names no scene.** A second Save waits for the first. If its document has errors,
the status says "Not saved. The document has errors", also when another scene is open by then. The refusal next to
it does name the file since task 45.

**Not checked by tasks 44 and 45:** anything with the 3D view drawn (every walk used Chromium with WebGL off), and
the API under `npm run api` with its watcher (the walks ran its built `dist/server.js`).
