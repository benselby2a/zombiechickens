// Entry point: loading, the "tap to start" splash (browsers need a gesture before audio),
// canvas scaling and the fixed-step loop. Exposes window.__zc for the smoke test.
import { W, H, STEP } from "./config.js";
import { loadImage, loadAllImages } from "./assets.js";
import { loadEffects, loadMusic, playCue, playMusic, resumeAudio } from "./audio.js";
import { ignoreHeldKeys, setOnAnyKey, beginFrame, endFrame } from "./input.js";
import { initTouch, setHitButton, setOnFirstPointer } from "./touch.js";
import { G, update, hitButton, startGame } from "./game.js";
import { initRender, render } from "./render.js";

const canvas = document.getElementById("game");
let loading = true;
let started = false;

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
}
window.addEventListener("resize", fit);
fit();

function start() {
  if (started || loading) return false;
  started = true;
  ignoreHeldKeys();
  resumeAudio();
  playCue("zombiechickens");
  playMusic("happymenu");
  G.endtime = G.now;
  return true;
}

initRender(canvas);
initTouch(canvas);
setHitButton((x, y) => (started ? hitButton(x, y) : null));
setOnFirstPointer(() => start());
setOnAnyKey(() => start());
// iOS only unlocks audio inside touchend/click handlers.
for (const ev of ["touchend", "click"]) document.addEventListener(ev, resumeAudio, { passive: true });

function step() {
  beginFrame();
  update();
  endFrame();
}

let last = performance.now();
let acc = 0;
function frame(t) {
  acc += Math.min(250, t - last);
  last = t;
  for (; acc >= STEP; acc -= STEP) if (started) step();
  render(started ? null : loading ? "Loading..." : "Tap or press any key to start");
  requestAnimationFrame(frame);
}

async function init() {
  requestAnimationFrame(frame);
  await loadImage("t_zombiechickens", "assets/img/t_zombiechickens.png");
  const fonts = document.fonts ? document.fonts.load('19px "Comic Neue"').catch(() => {}) : null;
  await Promise.all([loadAllImages(), loadEffects(), fonts]);
  loading = false;
  loadMusic(); // background: the game is playable before the music arrives
}
init().catch((e) => { console.error(e); loading = false; });

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {}); // offline support is optional
}

// Test hook: run n updates synchronously, start the game, read state.
window.__zc = { G, start, startGame, tick: (n = 1) => { for (let i = 0; i < n; i++) step(); } };
