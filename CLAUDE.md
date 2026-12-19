# Zombie Chickens: agent notes

Browser port of an XNA game (original C# in `Old Zombie Chickens/Game Of Life/`, reference only).
Static site, no build step: GitHub Pages serves `main` from the repo root. Single player; co-op is cut for now.

## Commands
- `npm test`: unit tests (Node built-in runner, about 0.2 s, dots output).
- `npm run test:smoke`: headless Chromium plays menu, game, game over and touch in about 2 s. Prints one line.
- `npm run check`: both. Run it before every commit.
- `npm run serve`: local server on :8123. ES modules don't load from `file://`.
- `bash tools/convert_assets.sh`: rebuild `assets/` from the original content (needs ffmpeg).

## Where things live (read only the module you need)
| File | Owns |
|---|---|
| `js/config.js` | constants (W, H, SCALE, STEP), small helpers. Pure. |
| `js/collision.js` | per-pixel collision maths. Pure, unit tested. |
| `js/entities.js` | Weapon, Player, Projectile, Hutch, Level, EnemyGen, upgrade tables. Pure (textures are image keys), unit tested. |
| `js/game.js` | all mutable state in `G`, `update()`, level flow, collisions, on-screen button rects (`buttons()`). |
| `js/render.js` | all drawing. Reads `G`, never changes game rules. |
| `js/input.js` | keyboard (`down`, `released`) and gamepad. |
| `js/touch.js` | touch sticks, taps and clicks become actions (`takeActions`), `isTouchUI()`. |
| `js/audio.js` | sound cues with the original XACT volumes. `playCue`, `playMusic`. |
| `js/assets.js` | image loading, `tinted()`, `mask()`. |
| `js/main.js` | splash/audio unlock, fixed 60 Hz loop, `window.__zc` test hook. |

## Conventions
- Game time is `G.now` (ms) and advances `STEP` per `update()`. Never use wall-clock time in rules.
- Anything Node-testable stays free of DOM and audio imports (config, collision, entities).
- A new on-screen button: add a rect in `buttons()` (game.js), handle its action in `handleActions`, draw it in `drawButtons` (render.js).
- Tests drive the game with `window.__zc.tick(n)` rather than waiting in real time. Keep the smoke test under about 3 s.
- Take screenshots only when a change is visual. Logic changes are covered by `npm run check`.

## Deliberate changes from the original
Fire is on Space/Shift, not Ctrl (Ctrl+W/N close or open browser windows). Gamepad and touch sticks no longer reset keyboard steering. Every shell can hit per frame (the original allowed one hit per frame). Shells spawn along their own direction. Upgrades cost exactly their price (the original needed one point more). The last level repeats instead of going quiet. Explosion particles keep a fixed spin. Blood cleanup no longer skips items. Collision scans only the overlapping region (results match the original full scan; see the unit test).
