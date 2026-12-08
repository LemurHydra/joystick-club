# Joystick Club

A small browser arcade: six hand-built games, no accounts, no ads, no tracking. Best scores live in `localStorage` on the player's device.

## Games

| # | Cabinet | Type | Controls |
|---|---------|------|----------|
| 01 | Worm Run | Snake | Arrows / WASD, swipe |
| 02 | Double Up | 2048 | Arrows / WASD, swipe |
| 03 | Brick Shift | Breakout | Mouse / arrows |
| 04 | Pair Hunt | Memory match | Click / tap |
| 05 | Minesweeper | Logic | Click, right-click or flag mode |
| 06 | Night Pong | Pong vs. house AI | Mouse / arrows |

## Run locally

The site is plain HTML, CSS and ES modules — no build step and no dependencies.

```bash
python3 -m http.server 3000
# open http://localhost:3000
```

Any static file server works, including `npx serve .`.

## Structure

```
index.html            page shell, masthead, catalogue, cabinet stage
assets/styles.css     full design system and game styles
assets/main.js        catalogue data, hash router, score storage
assets/games/*.js     one module per cabinet, each exports create(root, api)
```

Every game module returns `{ restart, destroy }`, so opening another cabinet always tears the previous one down cleanly.

## Deploy

The repository is static, so Vercel serves it without a build step: framework preset **Other**, no build command, output directory `.` (the repository root).

## Licence

MIT for the code. Fonts are served by Google Fonts (Anton, Instrument Sans, Silkscreen) under the SIL Open Font License.
