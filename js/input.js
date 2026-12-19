// Keyboard (by KeyboardEvent.code) and Gamepad API state.
// "released" means released since the last update (XNA: up now, down last frame).
const keysDown = new Set();
const keysReleased = new Set();
const ignoreRelease = new Set(); // keys held while the splash was dismissed
const GAME_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter", "Escape", "Slash",
  "ShiftLeft", "ShiftRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "KeyN", "KeyM",
  "KeyF", "KeyP", "Comma", "Period", "Digit1", "Digit2", "Digit3", "Numpad1", "Numpad2", "Numpad3",
]);

let onAnyKey = () => {};
export const setOnAnyKey = (fn) => { onAnyKey = fn; };

window.addEventListener("keydown", (e) => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  keysDown.add(e.code);
  onAnyKey();
});
window.addEventListener("keyup", (e) => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  keysDown.delete(e.code);
  if (ignoreRelease.delete(e.code)) return;
  keysReleased.add(e.code);
});
window.addEventListener("blur", () => keysDown.clear());

export const down = (...codes) => codes.some((c) => keysDown.has(c));
export const released = (...codes) => codes.some((c) => keysReleased.has(c));

// Call when the splash is dismissed so the key that did it doesn't also press a menu item.
export function ignoreHeldKeys() {
  keysReleased.clear();
  keysDown.forEach((k) => ignoreRelease.add(k));
}

// Gamepads: index 0 -> player 1, index 1 -> player 2. Standard mapping button numbers.
let pads = [null, null];
const padPrev = [{}, {}];
export const pad = (i) => pads[i];
export const padDown = (i, b) => !!(pads[i] && pads[i].buttons[b] && pads[i].buttons[b].pressed);
export const padReleased = (i, b) => !padDown(i, b) && !!padPrev[i][b];

export function beginFrame() {
  const list = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  pads = [list[0] || null, list[1] || null];
}

export function endFrame() {
  keysReleased.clear();
  for (let i = 0; i < 2; i++) {
    padPrev[i] = {};
    if (pads[i]) pads[i].buttons.forEach((b, j) => { padPrev[i][j] = b.pressed; });
  }
}
