---
title: Unslop Solstice's UI text and look
created: 2026-12-01
status: promoted
---

Promoted to [task 33](../briefs/done/33-unslop-the-ui-text-and-look.md), built 2026-12-08.

The findings and the reasons are in [the wiki page](../wiki/ai-tells.md). This todo waits for the owner's go on it and
on its owner calls. No brief is filed yet. Paths are from the repo root. Every "Today" cell is copied from the source as
of 2026-12-01. Two strings that the docs quote are not here: they are owner call 3 on the page.

## The words

### Toolbar and render

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/web/src/ui/Toolbar.tsx:71` | `"Which scene is open — the files the API serves"` | `"Which scene is open, from the files the API serves"` | 13 |
| `apps/web/src/ui/Toolbar.tsx:211` | `"Render queue cancelled — no folder chosen"` | `"Render queue cancelled, no folder chosen"` | 13 |
| `apps/web/src/ui/Toolbar.tsx:215` | `"This browser cannot write a folder — images may be blocked after the first"` | `"This browser cannot write a folder. Images may be blocked after the first"` | 13 |
| `apps/web/src/ui/Toolbar.tsx:224` | `shots in order — ${String(` | `shots in order. ${String(` (assembled: "Path-trace all 3 shots in order. N samples, about T on the machine this was measured on. Each image downloads as it finishes; cancelling stops the queue.") | 13 |
| `apps/web/src/ui/RenderOverlay.tsx:72` | `"Stop this render — Escape also works"` | `"Stop this render. Escape also works"` | 13 |

### Inspector

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/web/src/ui/Inspector.tsx:256` | `"Could not load the physics engine — drop to floor is unavailable"` | `"Could not load the physics engine. Drop to floor is unavailable"` | 13 |
| `apps/web/src/ui/Inspector.tsx:358` | `"Proxy geometry — this asset is not downloaded."` | `"Proxy geometry. This asset is not downloaded."` | 13 |

### Opening, saving and errors

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/web/src/lib/scene-source.ts:56` | `` `The API did not return ${id}.scene.json — opened the bundled copy` `` | `` `The API did not return ${id}.scene.json. Opened the bundled copy` `` | 13 |
| `apps/web/src/lib/scene-source.ts:88` | `"Not saved — the document has errors"` | `"Not saved. The document has errors"` | 13 |
| `apps/web/src/lib/scene-source.ts:93` | `"No API in this build — downloaded instead"` | `"No API in this build. Downloaded instead"` | 13 |
| `apps/web/src/lib/scene-source.ts:104` | `` `Not saved — ${doc.id}.scene.json changed on disk since it was opened` `` | `` `Not saved. ${doc.id}.scene.json changed on disk since it was opened` `` | 13 |
| `apps/web/src/lib/scene-source.ts:114` | `API refused the save (${outcome.status})` | `The API refused the save (${outcome.status})` (line 115 `"API refused the save"` the same; grows by 4 characters, the fix itself) | 11 (line 130 says "The API refused it") |
| `apps/api/src/features/scenes/errors.ts:5` | `is not a valid scene id — letters, digits, hyphen and underscore only` | `is not a valid scene id. Letters, digits, hyphen and underscore only` (the test at `apps/api/test/errors.test.ts:70` moves with it) | 13 |

### Dialogs and plan options

| File and line | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/web/src/ui/SceneDialogs.tsx:66` | `is erased the next time the scenes are rebuilt.` (the sentence starts on line 65, "What you draw here") | "Rebuilding the scenes erases what you draw here." (`apps/web/test/scene-source.test.tsx:267` asserts the whole paragraph and moves with it) | 29 |
| `apps/web/src/ui/SceneDialogs.tsx:172` | `here are lost if you do.` (the sentence starts on line 171, "your edits") | "Reload it to see the file as it is now. Reloading discards your edits here." | 29 |
| `apps/web/src/ui/plan/ToolBar.tsx:191` | `Click inside a building: the slab runs to the walls' outer faces` | `Click inside a building. The slab runs to the walls' outer faces` | 14 |
| `apps/web/src/ui/plan/ToolBar.tsx:24` | `There is no flip: ` (the next string, line 25, starts "flipping") | `There is no flip. ` and line 25 starts "Flipping" | 14 |

## The look

| File and line | Today | Fix | Rule |
|---|---|---|---|
| `apps/web/src/ui/Viewport.tsx:285` | `<span className="size-1.5 rounded-full bg-accent" />` before "Perspective · 50 mm" in the corner HUD | Delete the dot: it signals nothing, and no other HUD chip has one | Slop test (invented affordance); the nearest detector rule is `pulsing-dot`, which does not fire on a static dot |
| `apps/web/src/ui/SceneTree.tsx:152` | `text-[8.5px]` on the "Context · instanced" divider | `text-[9.5px]`, the size of `Divider` in `apps/web/src/ui/primitives.tsx` (line 78) | Slop test (type steps with no purpose); detector rules `tiny-text` and `undersized-ui-text` are silent on source |
| `apps/web/src/ui/Inspector.tsx:86` | `{kind.toUpperCase()}` in the entity badge | `{kind}`, with `uppercase` added to the span's classes on line 85, as every other caps label does | Capitals typed into a string, where the design sets caps in CSS |
