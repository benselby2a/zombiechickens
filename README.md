# Zombie Chickens

Protect the hutches from waves of zombie chickens in a tank that fires eggs. This is a browser port of an old XNA game (original source in `Old Zombie Chickens/`).

**Play:** enable GitHub Pages (Settings → Pages → Deploy from branch → `main`, `/ (root)`), then open the Pages URL.

## Controls
- **Keyboard:** arrow keys or WASD to drive, Space to fire, N/M or Q/E to turn the turret, 1/2/3 to upgrade, P to pause, Esc for the menu.
- **Fullscreen:** the game always fills the window; the button next to the speaker uses the full browser screen (desktop and iPad).
- **Mute:** press X or tap the speaker button. Your best score and mute choice are remembered on the device.
- **iPhone / iPad:** hold the device sideways. The left thumbstick drives, and the right thumbstick aims (hold it to fire). Tap the orange upgrade buttons, and use II to pause.
- **Gamepad:** left stick to drive, right stick to aim, RT to fire, X/Y/B to upgrade, Start to pause.

Every 5th level has a boss. On an iPhone or iPad, tap Share → Add to Home Screen to play full screen and offline.

## Development
```bash
npm run serve        # http://localhost:8123
npm run check        # unit + smoke tests (~2 s)
```
The smoke test needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`). See `CLAUDE.md` for the code layout.

Credits: coding by Ben Selby, sound effects by Tareq, Owen and Louise, textures by Owen.
