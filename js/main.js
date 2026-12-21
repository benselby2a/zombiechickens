// Entry point: loading, the "tap to start" splash (browsers need a gesture before audio),
// canvas scaling and the fixed-step loop. Exposes window.__zc for the smoke test.
import { STEP } from "./config.js";
import { computeView, view } from "./view.js";
import { toggleFullscreen } from "./fullscreen.js";
import { FX } from "./fx.js";
import { loadImage, loadAllImages } from "./assets.js";
import { loadEffects, loadMusic, playCue, playMusic, resumeAudio, suspendAudio } from "./audio.js";
import { ignoreHeldKeys, setOnAnyKey, beginFrame, endFrame } from "./input.js";
import { initTouch, setHitButton, setOnFirstPointer } from "./touch.js";
import { G, update, hitButton, startGame, layoutButtons, beginIntro, pauseIfPlaying, backToMenu } from "./game.js";
import { initRender, render } from "./render.js";

const canvas = document.getElementById("game");
let loading = true;
let started = false;

// The canvas always fills the window. The view grows past the 1280x720 world on other shapes of
// screen (see view.js); safe areas (notches) are read from CSS env() through a hidden probe.
const probe = document.createElement("div");
probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
document.body.appendChild(probe);

function fit() {
  const cs = getComputedStyle(probe);
  const px = (v) => parseFloat(v) || 0;
  const safe = { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) };
  computeView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, safe);
  const w = Math.round(view.cssW * view.pixelRatio);
  const h = Math.round(view.cssH * view.pixelRatio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  layoutButtons();
}
window.addEventListener("resize", fit);
window.addEventListener("orientationchange", () => { fit(); setTimeout(fit, 300); setTimeout(fit, 900); }); // iOS reports stale sizes right after rotating
if (window.visualViewport) window.visualViewport.addEventListener("resize", fit); // Safari's bars sliding in and out
window.addEventListener("pageshow", fit);
fit();

function start() {
  if (started || loading) return false;
  started = true;
  ignoreHeldKeys();
  resumeAudio();
  beginIntro();
  G.endtime = G.now;
  return true;
}

initRender(canvas);
initTouch(canvas);
// Fullscreen has to start inside the tap/click itself, so it is handled here and not queued.
setHitButton((x, y) => {
  const action = started ? hitButton(x, y) : null;
  if (action !== "fullscreen") return action;
  toggleFullscreen();
  return null;
});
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
let idle = 0;
// Phones can open the menus in portrait, but the game itself needs landscape: cover it and keep it paused.
const rotateEl = document.getElementById("rotate");
const coarse = window.matchMedia("(pointer: coarse)");
document.getElementById("rotate-menu").addEventListener("click", () => backToMenu());
function syncRotate() {
  const need = started && G.screen === "game" && coarse.matches && window.innerHeight > window.innerWidth;
  if (need) pauseIfPlaying();
  rotateEl.classList.toggle("on", need);
}
let ticks = 0;
function frame(t) {
  syncRotate();
  acc += Math.min(250, t - last);
  last = t;
  for (; acc >= STEP; acc -= STEP) if (started) step();
  if (started && ++ticks % 120 === 0) resumeAudio(); // no-op while running; revives audio iOS has suspended
  // A paused game is a still picture: redraw it only about 5 times a second to save battery.
  if (G.paused && G.screen === "game" && started && ++idle % 12 !== 0) { requestAnimationFrame(frame); return; }
  render(started ? null : loading ? "Loading..." : "Tap or press any key to start");
  requestAnimationFrame(frame);
}

// Out of view (tab switch, minimise, app switch, lock): pause the game and stop the audio. The
// browser already stops animation frames for hidden pages; coming back must not fast-forward.
function sleep() { pauseIfPlaying(); suspendAudio(); }
function wake() { acc = 0; last = performance.now(); idle = 0; resumeAudio(); }
document.addEventListener("visibilitychange", () => (document.hidden ? sleep() : wake()));
window.addEventListener("pagehide", sleep);
window.addEventListener("pageshow", wake);
window.addEventListener("blur", pauseIfPlaying); // clicked into another window

async function init() {
  requestAnimationFrame(frame);
  await loadImage("t_zombiechickens", "assets/img/t_zombiechickens.webp");
  const fonts = document.fonts ? document.fonts.load('19px "Comic Neue"').catch(() => {}) : null;
  await Promise.all([loadAllImages(), fonts]); // only art blocks the start; sounds arrive just after
  loading = false;
  await loadEffects().catch(() => {}); // cues are skipped silently until their file has loaded
  await loadMusic(); // the biggest files come last
  registerOffline(); // the offline cache downloads everything again, so it waits until the game has what it needs
}

function registerOffline() {
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {}); // offline support is optional
  }
}
init().catch((e) => { console.error(e); loading = false; });


// Test hook: run n updates synchronously, start the game, read state.
window.__zc = { G, view, FX, start, startGame, beginIntro: () => beginIntro(true), tick: (n = 1) => { for (let i = 0; i < n; i++) step(); } };
