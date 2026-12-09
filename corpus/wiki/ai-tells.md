---
summary: What an unslop pass changed in Solstice's UI text and look: researched 2026-12-01 (brief 11; 17 Change, 6 Owner, 13 Keep of 36 word findings; detector 0 hits on 56 files, 3 Change, 3 Owner, 12 Keep of 18 look findings), built 2026-12-08 (brief 33) with the recommendation on all six owner calls, the linter messages included. What was kept, and why, is here.
updated: 2026-12-08
---

# AI tells in Solstice's text and look

Research for [brief 11](../briefs/done/11-find-the-ai-tells-in-the-ui-text.md). Nothing outside `corpus/` changed. The 17
Change findings for the words and the 3 for the look are in [the todo](../todos/unslop-the-ui.md), which waits for the
owner's go. Quoted strings are copied from the source as of 2026-12-01.

## Summary

| Part | Measure | Count |
|---|---|---|
| Words | UI strings read (hand count; each ternary branch and template literal once, field labels included) | about 260 |
| Words | Files read | Read in full or at every message site: `ui/Toolbar`, `Inspector`, `SceneTree`, `Timeline`, `PlanView`, `RenderOverlay`, `SceneDialogs`, `primitives`, `plan/ToolBar`, `plan/SnapMarker`, `Viewport` (lines 55 to 70, 120 to 170, 255 to 304), `App`, `lib/scene-source`, `components/ui/Dialog` and `ThemeSwitch`, `styles.css`, `index.html`, and 3 API files. The other `.ts` and `.tsx` files (the plan hooks, `store`, `lib/`, `engine/`, the other `components/ui/` wrappers) were searched for quoted strings and read at each hit |
| Words | Findings | 36: 17 Change, 6 Owner, 13 Keep |
| Words | Change and Owner, by pattern | 13 (em dashes): 12 Change, 2 Owner. 14 (colon connectors): 2 Change. 29 (passive): 2 Change. 11 (two names for one thing): 1 Change, 5 Owner. One Owner row is counted under both 13 and 11 |
| Look | Files given to the detector, all of kinds it scans | 56 (30 `.tsx`, 24 `.ts`, 1 `.css`, 1 `.html`) |
| Look | Detector hits, by rule | 0 (none in any rule), with config and with `--no-config --no-design-system --no-inline-ignores` |
| Look | Judged findings | 18: 3 Change, 3 Owner, 12 Keep |

Solstice has little slop. The words are short and most say a cause and a next step. The one real cluster is the em dash:
13 messages join a state to its consequence with one ("Not saved — the document has errors"), in the status line, the
titles and the save flow. The look is a deliberate dark drafting-room style ("Darkroom", decided 2026-09-11) and the
code follows it; the findings are three small drifts and three taste calls.

## What was searched

- **Words.** `apps/web/src/` (every `.ts` and `.tsx`), `apps/web/index.html`, and `apps/api/src/` for errors that reach
  the page (`errors.ts`, `plugins/errors.ts`, `routes.ts`, `files.ts`). The files read are in the summary table. The web app has no
  manifest and no meta description (`index.html` holds a title, "Solstice", and a theme boot script).
- **The greps.** Dashes `—` and `–`, `…`, curly quotes, `!` in strings, the AI vocabulary of patterns 7 and 31, the UI
  phrases (`Oops|Whoops|Uh oh|Successfully|Something went wrong|Please |Welcome to|Get started|Let's|Click here`),
  emoji ranges, `(s)` plurals, and two capitalised words in a string (title case). The vocabulary and phrase greps
  also ran over `engine/`. Result: 15 em dashes in non-comment lines (13 prose, 2 empty-value markers), 0 en dashes,
  0 curly quotes, 0 vocabulary or phrase hits, 0 emoji (geometric, transport and check glyphs, judged below), 0
  exclamation marks in strings, 9 ellipses (all in-progress text), and one two-capital string, the scene title "Villa
  Carpathia" (`apps/web/src/scenes.ts:14`, a proper name). Comment lines also hold 4 em dashes; they are not UI text and were left out.
- **Left out of the words.** Scene files and schema field names (data), tests, `docs/`, logs, and strings a person
  types. `packages/schema/src/lint/rules/` writes the finding messages the Inspector shows and `openingProblems`
  returns (`apps/web/src/lib/drawing/openings.ts:63`); they are outside the brief's paths and appear as an owner call.
- **The look.** `node impeccable/scripts/detect.mjs --json apps/web/src apps/web/index.html`, run 2026-12-01 from a
  working copy with its parser packages (stderr did not say DEGRADED). Exit 0, `[]`. The repo has no `.impeccable/`
  config and no `DESIGN.md`, so the detector loaded none. Because it reported zero, it ran again with `--no-config
  --no-design-system --no-inline-ignores`: also `[]`, so nothing was hidden by an ignore. The detector reads `.tsx`,
  `.ts`, `.css` and `.html`; that is every file kind in these paths. The 56 files are 30 `.tsx`, 24 `.ts`, 1 `.css`
  and 1 `.html`. The JSON is in the session scratchpad.
- **By hand for the look.** `grep` for `border-l-`, `border-r-`, `border-s-`, gradients, shadows, blur, `animate-`, easing,
  `uppercase` and `tracking-`; the `text-[Npx]` sizes; `styles.css` and `looks.ts`; each main screen's component.
- **Left out of the look.** The WebGL canvas and the renderer's shaders, and anything that needs a running app:
  contrast at real sizes, overflow, motion. `apps/web/test/contrast.test.ts` already covers token contrast.
- **Rulings applied.** No approved design binds Solstice (it was not on the estate board). The Darkroom decision in
  `decisions.md` (2026-09-11: near-black chrome, hairline separation, sun-amber accent) and `decisions-web.md` (the
  theme, the View menu, the Base UI wrappers) are the recorded rulings. The glossary's `_Avoid_` lines were read.

## The words, before and after

Full table in the todo. The rows that show each pattern best:

| `file:line` | Today | Proposed | Pattern |
|---|---|---|---|
| `apps/web/src/lib/scene-source.ts:88` | `"Not saved — the document has errors"` | `"Not saved. The document has errors"` | 13 |
| `apps/web/src/lib/scene-source.ts:104` | `` `Not saved — ${doc.id}.scene.json changed on disk since it was opened` `` | `` `Not saved. ${doc.id}.scene.json changed on disk since it was opened` `` | 13 |
| `apps/web/src/ui/Toolbar.tsx:215` | `"This browser cannot write a folder — images may be blocked after the first"` | `"This browser cannot write a folder. Images may be blocked after the first"` | 13 |
| `apps/web/src/ui/Inspector.tsx:358` | `"Proxy geometry — this asset is not downloaded."` | `"Proxy geometry. This asset is not downloaded."` | 13 |
| `apps/web/src/ui/RenderOverlay.tsx:72` | `"Stop this render — Escape also works"` | `"Stop this render. Escape also works"` | 13 |
| `apps/web/src/lib/scene-source.ts:114` | `API refused the save (${outcome.status})` | `The API refused the save (${outcome.status})` | 11 |
| `apps/web/src/ui/plan/ToolBar.tsx:191` | `Click inside a building: the slab runs to the walls' outer faces` | `Click inside a building and the slab runs to the walls' outer faces` | 14 |
| `apps/web/src/ui/plan/ToolBar.tsx:24` | `There is no flip: ` | `There is no flip. ` (line 25 starts "Flipping") | 14 |
| `apps/web/src/ui/SceneDialogs.tsx:66` | `is erased the next time the scenes are rebuilt.` | "Rebuilding the scenes erases what you draw here." | 29 |
| `apps/web/src/ui/SceneDialogs.tsx:172` | `here are lost if you do.` | "Reload it to see the file as it is now. Reloading discards your edits here." | 29 |

Pattern 11 is the one about names. A refusal is "API refused the save" (`scene-source.ts:114`) and "The API refused it"
(130). The other pattern 11 findings are owner calls below. Everything else the words found is the em dash. Proposed texts are
the same length or shorter, except two rows: `Toolbar.tsx:71` grows by 3 characters ("from" does the dash's work) and
`scene-source.ts:114` by 4 ("The", which is the fix).

**Kept, with reasons** (13 findings):

- `apps/web/src/ui/Toolbar.tsx:77` and `apps/web/src/ui/Inspector.tsx:219`: a lone `"—"` is the blank for a missing
  value, not a sentence dash.
- `apps/web/src/ui/plan/useWallTool.tsx:102`, `apps/web/src/ui/plan/useOpeningTool.tsx:103`,
  `apps/web/src/ui/plan/useSelectTool.tsx:175`, `apps/web/src/state/store.ts:320` and `:361`: "Not placed: ...", "Not
  moved: ...", "Rejected: ...", "Undid: ..." are a label, then its reason. Not a mid-sentence connector.
- `apps/web/src/ui/Inspector.tsx:121` and `apps/web/src/ui/plan/ToolBar.tsx:157`: "Swings to the wall's left" is one
  wording in both places, as pattern 11 asks.
- `apps/web/src/ui/Toolbar.tsx:52` ("A render is running", why a button is disabled) and
  `apps/web/src/ui/Viewport.tsx:129` ("A render is already running", the answer to a second start): two situations.
- "Path-trace", "Path tracing", "Building BVH", "bearing", "ortho", "sill": terms of art (the brief rules them Keep).
- `apps/web/src/ui/Timeline.tsx:51`, `:54`, `:62`: `ALT`, `AZ`, `HDRI` are abbreviations of terms of art.
- `apps/web/src/ui/Inspector.tsx:32`: the load error says the cause and the next step ("Pick another from the toolbar,
  or fix the file and reload"), the opposite of patterns 25 and 27.
- `apps/web/src/ui/Toolbar.tsx:228`: "about T on the machine this was measured on" is a number with its caveat.
- `apps/web/src/ui/SceneDialogs.tsx:126`: "Starts with a letter" is the rule, short.
- The 9 ellipses (`apps/web/src/ui/SceneDialogs.tsx:97` "Creating…", `apps/web/src/lib/scene-source.ts:96` "Saving…", and seven
  more "Loading…", "Opening …", "Dropping …", "Checking for the API…" lines) end text that says work is in progress. None
  sits on a button that opens something.
- `apps/web/src/scenes.ts:14`: "Villa Carpathia" is a scene's proper name, so title case is right.
- `apps/web/src/ui/Viewport.tsx:142`, `:149` and `:156`: "Render failed: ...", "Could not write ...: ..." and "Queue
  stopped after N of M" name the cause and the count. ("Queue" beside `Toolbar.tsx:211`'s "Render queue cancelled" is
  a different event, a failure against a cancel.)
- The Floor tool and the slab it lays (`apps/web/src/ui/plan/ToolBar.tsx:43`): the glossary's Tool and a building part,
  not two names for one thing.

Also clean, by grep and reading: no title case in labels, buttons or dialog titles; no exclamation mark, "Oops",
"Please", "Successfully", "Welcome", "Get started", "Click here"; no puffery, hedging pile-ups or feelings in place of
facts; curly apostrophes: 0 lines (the code uses straight ones throughout).

## The look, before and after

Detector: 0 hits, so every row below is a read of the source against the slop test.

| `file:line` | Today | Fix | Detector rule or slop-test point | Verdict |
|---|---|---|---|---|
| `apps/web/src/ui/Viewport.tsx:285` | `<span className="size-1.5 rounded-full bg-accent" />`, a static dot before "Perspective · 50 mm" | Delete the dot | Invented affordance; `pulsing-dot` does not fire on it | Change |
| `apps/web/src/ui/SceneTree.tsx:152` | `text-[8.5px]` divider, the only 8.5px text in the app | `text-[9.5px]` like `Divider` | Type step with no purpose | Change |
| `apps/web/src/ui/Inspector.tsx:86` | `{kind.toUpperCase()}` | `{kind}` plus `uppercase` in the class | Caps typed into a string | Change |
| `apps/web/src/components/ui/Dialog.tsx:51` | `border border-line bg-panel p-4 text-ink shadow-2xl` on the dialog | none | `gpt-thin-border-wide-shadow`; the 4 px radius and hairline are Darkroom (`decisions.md`), and a floating layer over a busy canvas needs the shadow | Keep |
| `apps/web/src/components/ui/looks.ts:2` | `shadow-lg` on popups | none | same | Keep |
| `apps/web/src/ui/Timeline.tsx:96` | `bg-gradient-to-r from-band-dawn via-band-day to-band-dusk` | none | `gradient-text` / `ai-color-palette` do not apply: it is the day-length band, dark dawn, amber day and dusk tones, data not decoration | Keep |
| `apps/web/src/ui/Inspector.tsx:379` | `border-l pl-2` with `border-accent` when focused | none | `side-tab`: it is 1 px and groups an opening's fields; not a card stripe | Keep |
| `apps/web/src/ui/Viewport.tsx:300` | `backdrop-blur-sm` on the HUD chips (with `bg-chrome/80`) | none | Blur over a live canvas keeps the readout legible | Keep |
| `apps/web/src/ui/RenderOverlay.tsx:39` | `bg-chrome/95 px-4 py-3 backdrop-blur-sm` | none | 95 % opaque, the blur is nearly invisible; same reason | Keep |
| `apps/web/src/ui/primitives.tsx:4` | `font-mono text-[9.5px] tracking-[0.13em] text-subtle uppercase` on `PanelTitle` (`Divider` has the same at line 78) | none | `kicker-above-heading` does not fire: these are the panel's own header, not a kicker over a heading; `all-caps-body` is for body text | Keep |
| `apps/web/src/ui/Timeline.tsx:76` | `❚❚` and `▶` on the play button | none | Standard transport glyphs with an `aria-label` | Keep |
| `apps/web/src/components/ui/Checkbox.tsx:25` | `✓` (also `Select.tsx:68`) | none | Standard check mark | Keep |
| `apps/web/src/styles.css:13` | `--color-accent: #e8a33d` amber on near-black | none | Not the purple-to-blue palette; the Darkroom decision names "sun-amber" | Keep |
| `apps/web/src/ui/Inspector.tsx:24` | `role="alert"` boxes inside the aside panel | none | One level, not a card in a card | Keep |
| `apps/web/src/components/ui/looks.ts:3` | `motion-safe:transition-[opacity,scale] motion-safe:duration-100` | none | `bounce-easing`, `motion-rules` clear: 100 to 200 ms, only under `motion-safe`, a reduced-motion guard in `styles.css`, no bounce, no pulse | Keep |

## Owner calls

1. **Names that drift from the glossary** (pattern 11, three findings). Choice A: leave them and note the plain words in
   the glossary. Choice B: change the text to the glossary's words. Recommend A for all three, since each plain word
   reads better to a person drawing a house than the document's term.
   - *Scene file or scene document.* `glossary.md` avoids "scene file". The UI says "saved as a new scene file"
     (`apps/web/src/ui/Toolbar.tsx:31`, `apps/web/src/ui/SceneDialogs.tsx:111` and `:112`), "document" in
     `scene-source.ts:88` and `apps/web/src/ui/PlanView.tsx:22`, "scene" in `scene-source.ts:122` and `:127`, and "house"
     for the same new thing in the "New house" button and dialog titles. "File" is literal where the text is about a
     `.scene.json` on disk.
   - *Building or structure.* The glossary calls a connected group of walls a Structure and avoids "building". The Floor
     tool says "Click inside a building" (`apps/web/src/ui/plan/ToolBar.tsx:43` and `:191`).
   - *The bare word "Plan".* The glossary says to avoid "plan" on its own. The toolbar button is `Plan`
     (`apps/web/src/ui/Toolbar.tsx:133`), and the surface's `aria-label` already says "Plan view"
     (`apps/web/src/ui/plan/PlanSurface.tsx:211`). Renaming the button to "Plan view" widens a toolbar that status.md
     already lists as wider than 1280 px.
2. **Lint messages in `packages/schema/src/lint/rules/`** (pattern 13, outside the brief's paths). The Inspector shows
   them, and `openingProblems` (`apps/web/src/lib/drawing/openings.ts:63`) hands them to "Not placed: ...". 21 lines in 5
   of the 7 rule files carry an em dash, across 31 message sites, e.g. `` `wall "${wall.id}" has zero length — start and end
   are the same point` `` (`walls.ts:19`). Tests in `packages/schema/test/` assert on some. Choice A: include them. Choice
   B: leave them, since they are linter output for a document author. Recommend A as a second step after the 17 text
   rows, so one brief does not reach into a package.
3. **Strings a doc quotes** (the notes' gazette rule: a quoted string is an owner call). Choice A: change the string
   and the doc line together. Choice B: keep both. Recommend A for both.
   - `apps/web/src/lib/scene-source.ts:109`, `"API unreachable — downloaded instead"` (patterns 13 and 11), quoted at
     `docs/getting-started.md:115`. Proposed: `"The API is not answering. Downloaded instead"`, the wording of
     `scene-source.ts:128` and `apps/web/src/ui/Toolbar.tsx:35`.
   - `apps/web/src/ui/Viewport.tsx:234`, `` `${loaded.sizes.size} model(s) loaded` `` (pattern 11, since the Inspector and the
     glossary say "asset"; plus the `(s)`), quoted at `docs/images/shots.md:7`. Proposed: `` `${n} ${n === 1 ? "asset" :
     "assets"} loaded` `` with `n` the count (longer, and it fixes the plural).
4. **Type scale** (look). 11 sizes, `text-[8.5px]` to `text-[16px]`, five of them half a pixel apart (9.5, 10, 10.5,
   11, 11.5). Choice A: keep; the density is Darkroom. Choice B: collapse to about five steps (10, 11, 12, 13, 14).
   Recommend A once the 8.5 px divider is fixed; B touches about 100 class names for little gain.
5. **Two button voices** (look). `New house` and `Plan` are mono, 10 px, caps (`apps/web/src/ui/Toolbar.tsx:86`, `:129`);
   `Undo`, `Redo`, `Save`, `Render` and `Render all` are sans, 12 px, sentence case (`:142`, `:151`, `:162`, `:198`,
   `:230`). Choice A: keep; toggles and modes read as instruments, commands as actions. Choice B: one voice. Recommend
   A, but `New house` is a command in the instrument voice, so move it to sans if either row changes.
6. **Glyphs as tree icons** (look). `apps/web/src/ui/SceneTree.tsx:9` to `:12` and the `glyph=` props (`◈ ▤ ▭ │ ▬ ◇ ◦ ⌇
   ❖ ⫿ ⊓ ⌸ ◹ ✦ ▦ ═`) stand in for icons. They are letters-as-icons, and the rarer ones depend on the font in use. Choice
   A: keep. Choice B: small inline SVG icons. Recommend A, and look at the tree once on the GPU machine to see whether
   any glyph falls back to a box.

## Found while reading

No pattern number, so not counted above.

- `apps/web/src/ui/Timeline.tsx:49`: `doc.solar.date.toUpperCase()` does nothing; the date is an ISO date ("2026-09-12").
- `apps/web/src/App.tsx:50` and `:51`: `error(s)` and `warning(s)` hedge the plural. Proper plurals need a count check.
- `apps/web/src/ui/Viewport.tsx:142` and `:149`: `String(error)` puts "Error: " in the text, so a failed load reads "Render
  failed: Error: Could not load the renderer: ...".
- `apps/web/src/styles.css:20` and `:21` name "Archivo" and "JetBrains Mono", but nothing loads them (no font package, no
  `@font-face`, no link in `index.html`), so the app draws in the system fonts unless the visitor has them installed. Nothing in `corpus/wiki/` or `docs/` says
  they were meant to be self-hosted.

## Outcome (2026-12-08)

The owner took the recommendation on all six calls; [brief 33](../briefs/done/33-unslop-the-ui-text-and-look.md) built
it in three commits:

- **The words.** The 17 Change rows as proposed, and call 3 A ("The API is not answering. Downloaded instead";
  `` `${n} ${n === 1 ? "asset" : "assets"} loaded` ``) with their two docs lines. The two tests moved with their strings.
- **The look.** The HUD dot is gone, the divider is 9.5 px, and the badge sets its capitals in CSS. Before and after in
  [verify/2026-12-08-unslop](../verify/2026-12-08-unslop/).
- **Call 2 A.** The 31 em dashes in the linter messages became a full stop and a capital, or a comma. "Cannot verify it
  covers anything" reads "What it covers cannot be checked"; the roof overhang message, which chained two dashes, says
  where the footprint and the walls beneath it span. Eight lint test assertions moved.
- **Calls 1, 4, 5 and 6 A.** The plain words stay ([glossary.md](glossary.md) notes them), and so do the type scale,
  the two button voices and the glyph icons. The "Found while reading" items above are untouched.
