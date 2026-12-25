# README images

How each image was made, so the next refresh is a re-run. Re-take an image when the screen it shows changes. All five use made-up content: the bundled Greenhollow scene, or a new house drawn on its site.

| File | Shows | How to reach that state | Viewport | Data | Taken |
|---|---|---|---|---|---|
| sun-path.gif | Greenhollow from above while the solar clock runs 07:30 to 19:30 | `npm run dev`, wait for "16 assets loaded" in the footer, pick the Overview shot in Shot to render, then set the Solar time slider from 07:30 to 19:30 in 12-minute steps, one screenshot per step | 1440×900 @1x, GIF 960 px wide, 61 frames at 8 fps, 64 colours | Greenhollow, CC0 assets downloaded | 2026-12-25 |
| wall-inspector.webp | The garden side with wall W-02 selected and its fields in the inspector | same, pick the Garden three-quarter shot, set the Solar time slider to 10:15, click W-02 in the scene tree | 1440×900 @2x | Greenhollow, CC0 assets downloaded | 2026-12-25 |
| living-room.webp | The furnished living room at eye height, roofs hidden | same, View: No roofs, an extra camera (below), Solar time 12:30; cropped to the 3D view | 1440×900 @2x, crop `2012:1426:392:92` | Greenhollow, CC0 assets downloaded | 2026-12-25 |
| plan.webp | The generated ground-floor plan | same, press PLAN, then SHEET; cropped to the white sheet | 1440×1320 @2x, crop `1308:1552:744:208` | Greenhollow | 2026-12-25 |
| draw-house.gif | New house, four typed walls, a door, two windows, a room, Save | `npm run dev` and `npm run api` against a scratch copy of `scenes/`, then the beats below, one screenshot per beat | 1440×900 @1x, GIF 960 px wide, 13 s | an empty level on Greenhollow's site, named Sample Cottage | 2026-12-25 |

## How they were captured

Playwright's Chromium, headless, with WebGL on SwiftShader (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`). It draws a few frames a second, too slow to record the sun-path study playing in real time, so the GIF is stepped instead: each frame sets the clock, waits 1.2 s for the viewport to redraw, and takes a screenshot. The step that sets the clock:

```js
const el = document.querySelector('input[aria-label="Solar time"]');
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "450"); // minutes after midnight
el.dispatchEvent(new Event("input", { bubbles: true }));
```

Shot to render is a Base UI select and View is a menu. Drive both from the keyboard. For the select, focus the combobox by its name, press Enter, press ArrowDown until the option with `data-highlighted` is the one you want, press Enter. For the menu, focus the button whose name starts with "View:", press Enter, press ArrowDown until the choice has the focus, press Enter, then Escape. A pointer click on an option can time out, because the software renderer keeps the page too busy for Playwright to see it stand still. Take one image per run for the same reason: two pages at once take more than twice as long.

Take the window 1440 wide, so a new image has the same layout as the others. The toolbar fits from 1280 up.

The 61 frames were joined at 8 fps:

```bash
ffmpeg -framerate 8 -i f%03d.png \
  -vf "scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
  -loop 0 sun-path.gif
```

At 96 colours the GIF came out at 5.3 MB, over the 5 MB budget; 64 made 4.6 MB with no visible loss.

Screenshots: `ffmpeg -i shot.png -vf crop=... -c:v libwebp -quality 82 shot.webp`, with the crops in the table. The plan needs the tall viewport. At 1440×900 the sheet is taller than its pane.

## The living room

The scene has no shot inside the house, so the capture adds one to the copy the browser receives, and nothing on disk changes. Playwright intercepts the API's reply, which is the scene document, and appends a shot:

```js
await page.route(/\/scenes\/greenhollow$/, async (route) => {
  const response = await route.fetch();
  const doc = await response.json();
  doc.shots.push({ ...doc.shots[0], id: "living", name: "Living room",
    camera: { position: [1.5, 1.6, -25.0], target: [-4.5, 0.9, -30.5], focalLength: 20 } });
  await route.fulfill({ response, json: doc });
});
```

This needs `npm run api` running, since the editor loads scenes through it. The image is cropped to the 3D view, so the picker, which would name a shot the scene does not have, stays out of it. With the roofs on, the room is too dark to read in the software viewport.

## The drawing GIF

Never point the API at the repo's own `scenes/` for this: New house writes a scene file there. Copy the folder and start the API on the copy, and delete `sample-cottage.scene.json` from the copy before a second run:

```bash
cp -r scenes /tmp/solstice-scenes
SOLSTICE_SCENES_DIR=/tmp/solstice-scenes SOLSTICE_INDEX_DB=/tmp/solstice-index.db npm run api
npm run dev
```

The beats, at 1440×900, one screenshot after each. The plan opens at 27 px a metre, and a click at (596, 356) snaps to the grid origin.

1. New house, title "Sample Cottage", Create. The plan view opens with the Wall tool.
2. Click (596, 356). For each leg move the pointer the way the wall runs, type the length, Tab, the bearing, then screenshot, Enter, screenshot: `8` `90`, `6` `180`, `8` `270`, `6` `0`. A last Enter ends the chain.
3. Door, click the middle of the south wall. Window, click the north wall, then the east wall. Move the pointer off the plan before each screenshot, or the next window's preview shows "Does not fit".
4. Room, click inside, type "Living room", Add room. Select, then Save. The footer says "Saved".

The tool buttons are named Door, Window, Room and Select; the capitals are CSS. Join the 17 frames with an ffmpeg concat list, 0.45 s a frame, about 1 s on the dialog, the closed walls and the room, 2.2 s on the last, then the palette filter above at 96 colours and `fps=10`.
