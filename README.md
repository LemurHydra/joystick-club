# Joystick Club

A browser game library: forty-five hand-built games across arcade, puzzle, word, reflex, strategy and cards. No accounts, no ads, no tracking. Best scores live in `localStorage` on the player's device.

## Games

| # | Cabinet | Type | Since | Controls |
|---|---------|------|-------|----------|
| 01 | Worm Run | Arcade | 1976 | Arrows / WASD, swipe |
| 02 | Double Up | Puzzle | 2014 | Arrows / WASD, swipe |
| 03 | Brick Shift | Arcade | 1976 | Mouse / arrows |
| 04 | Pair Hunt | Puzzle | 1959 | Click / tap |
| 05 | Minesweeper | Puzzle | 1989 | Click, right-click or flag mode |
| 06 | Night Pong | Arcade | 1972 | Mouse / arrows |
| 07 | Falling Blocks | Arcade | 1984 | Arrows, space |
| 08 | Invaders | Arcade | 1978 | Arrows, space |
| 09 | Cave Flap | Arcade | 2013 | Space / tap |
| 10 | Light Cycles | Arcade | 1982 | Arrows / WASD |
| 11 | Blackout | Puzzle | 1995 | Click |
| 12 | Slide Fifteen | Puzzle | 1880 | Click / tap |
| 13 | Towers of Hanoi | Puzzle | 1883 | Click / tap |
| 14 | Three In A Row | Strategy | 1300 BC | Click |
| 15 | Five Letters | Word | 2021 | Keyboard / on-screen keys |
| 16 | Hangman | Word | 1890 | Click |
| 17 | Quick Draw | Reflex | 2004 | Click |
| 18 | Mole Rush | Reflex | 1976 | Click / tap |
| 19 | Twenty-One | Card | 1700 | Click |
| 20 | Follow the Lights | Reflex | 1978 | Click / tap |
| 21 | Crack the Code | Puzzle | 1970 | Click |
| 22 | Four In A Row | Strategy | 1974 | Click |
| 23 | Typing Sprint | Word | 1874 | Keyboard |
| 24 | Moon Lander | Arcade | 1969 | Arrows, up to thrust |
| 25 | Rock Field | Arcade | 1979 | Arrows, space |
| 26 | Dot Chase | Arcade | 1980 | Arrows / WASD |
| 27 | Road Hop | Arcade | 1981 | Arrows / WASD, side taps |
| 28 | Cloud Bounce | Arcade | 2009 | Left / right arrows |
| 29 | Tower Stack | Arcade | 2019 | Space / click / tap |
| 30 | Crate Push | Puzzle | 1982 | Arrows / WASD, undo |
| 31 | Number Grid | Puzzle | 1979 | Click, number pad |
| 32 | Pipe Dream | Puzzle | 1989 | Click to rotate |
| 33 | Labyrinth | Puzzle | 1980 | Arrows / WASD |
| 34 | Word Scramble | Word | 1970 | Keyboard |
| 35 | Letter Grid | Word | 1976 | Click adjacent letters |
| 36 | Word Search | Word | 1968 | Click first and last letter |
| 37 | Grid Pixels | Puzzle | 1987 | Click, right-click to cross |
| 38 | Draughts | Strategy | 1100 | Click |
| 39 | Reversi | Strategy | 1883 | Click |
| 40 | Last Stone | Strategy | 1500 BC | Click |
| 41 | Kalah | Strategy | 700 | Click |
| 42 | Klondike | Card | 1870 | Click |
| 43 | Draw Poker | Card | 1979 | Click |
| 44 | Target Practice | Reflex | 1990 | Click / tap |
| 45 | Stop the Bar | Reflex | 1995 | Space / click |

## Run locally

The site is plain HTML, CSS and ES modules — no build step and no dependencies.

```bash
python3 -m http.server 3000
# open http://localhost:3000
```

Any static file server works, including `npx serve .`.

## Structure

```
index.html              page shell, masthead, library, cabinet stage
assets/styles.css       design system, shell layout, stage
assets/library.css      filters, card tuning, styles for cabinets 11-25
assets/library-2.css    cabinet styles for 26-45
assets/catalogue.js     merges the two catalogue halves into GAMES
assets/main.js          filters, hash router, score storage
assets/games/*.js       one module per cabinet, each exports create(root, api)
```

The catalogue is split in two so each file stays small: `assets/catalogue/base.js` holds cabinets 01-25 and `assets/catalogue/extra.js` holds 26-45. `assets/catalogue.js` exports `GAMES = [...BASE, ...EXTRA]`, and `assets/main.js` imports it.

Every game module returns `{ restart, destroy }`, so opening another cabinet always tears the previous one down cleanly. The shared API is tiny: `setScore`, `getBest`, `submit` for local bests, plus the `makeOverlay` and `makeCanvas` helpers.

## Adding a game

1. Add an entry to `assets/catalogue/extra.js` (or `base.js`) with a unique `id`, category, year and score labels.
2. Create `assets/games/<id>.js` exporting `create(root, api)` and, if it needs new styles, a matching block in `assets/library-2.css`.
3. Use the helpers in `assets/games/shared.js`; call `api.submit(value)` when a run ends.

## Deploy

The repository is static, so Vercel serves it without a build step: framework preset **Other**, no build command, output directory `.` (the repository root). Pushes to `main` deploy automatically.

## Licence

MIT for the code. Fonts are served by Google Fonts (Anton, Instrument Sans, Silkscreen) under the SIL Open Font License.
