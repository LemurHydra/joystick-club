# Joystick Club

A browser game library: one hundred and seventeen hand-built games across arcade, puzzle, word, brain, reflex, strategy and cards. No accounts, no ads, no tracking. Best scores live in `localStorage` on the player's device.

## The library

| Type | Cabinets |
|------|----------|
| Arcade | 33 |
| Puzzle | 24 |
| Strategy | 17 |
| Reflex | 16 |
| Word | 12 |
| Card | 9 |
| Brain | 6 |

The catalogue is split across `assets/catalogue/`: `base.js`, `extra.js`, `third.js` and `fourth.js` hold the classic shelves, `fifth.js` is the modern shelf (survivor arenas, endless runners, tower defense, auto-battlers, boss patterns, a deck-builder and an idle cabinet), and `sixth.js` is the Poki-style shelf: pool, mini golf, a block-clear puzzle, a bubble shooter, a fruit slicer, a rope swing, a drift road, a kart arena, a merge jar, a parking-lot puzzle, a helix drop and a penalty shootout.

## Run locally

The site is plain HTML, CSS and ES modules — no build step and no dependencies.

```bash
python3 -m http.server 3000
# open http://localhost:3000
```

Any static file server works, including `npx serve .`.

## Structure

```
index.html               page shell, masthead, club card, library, cabinet stage
assets/catalogue.js      the combined catalogue
assets/catalogue/*.js    one file per shelf, each entry is a plain object
assets/main.js           search, filters, router, scores, daily cabinet, stamps
assets/audio.js          the WebAudio cue engine and the mute switch
assets/games/*.js        one module per cabinet, each exports create(root, api)
assets/games/shared.js   canvas, overlay and touch-pad helpers
assets/*.css             design system, library tuning, club layer, full screen
```

Every game module returns `{ restart, destroy }`, so opening another cabinet always tears the previous one down cleanly. The shared API is tiny: `setScore`, `getBest`, `submit` for local bests, plus the `makeOverlay` and `makeCanvas` helpers.

## Adding a game

1. Add an entry to the matching shelf file in `assets/catalogue/` with a unique `id`, category, year and score labels.
2. Create `assets/games/<id>.js` exporting `create(root, api)`.
3. Use the helpers in `assets/games/shared.js`; call `api.submit(value)` when a run ends.

## Deploy

The repository is static, so Vercel serves it without a build step: framework preset **Other**, no build command, output directory `.` (the repository root). Pushes to `main` deploy automatically.

## Licence

MIT for the code. Fonts are served by Google Fonts (Anton, Instrument Sans, Silkscreen) under the SIL Open Font License.
