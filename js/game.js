// Game state and the per-update rules (BirdSwatter.cs Update and helpers). Single player.
// All mutable state lives in G so render.js and tests can read it.
import { W, H, STEP, DEG, rand, randInt, srandInt, seedSpawns, clamp } from "./config.js";
import { img, mask } from "./assets.js";
import { playCue, playMusic, toggleMute, playHaunt, nudgeVolume, setLoops } from "./audio.js";
import { load, save } from "./storage.js";
import { spriteMatrix, texturesCollide } from "./collision.js";
import { planWaves } from "./waves.js";
import { enabled as onlineEnabled, loadBoard, askName, submitRun } from "./online.js";
import { dayKey } from "./leaderboard.js";
import { emptyStats, newlyUnlocked, cleanUnlocked } from "./goals.js";
import { cardInfo, drawCards, applyCard, splashRadius, splashDamage } from "./cards.js";
import { Player, Hutch, Level, EnemyGen, Text, LEVELS, clampToPen, COST, BOSS_EVERY, prune, hitStop, comboMultiplier, zigStep, crateSpot } from "./entities.js";
import { down, released, pad, padDown, padReleased } from "./input.js";
import { touch, stickVector, takeActions, isTouchUI } from "./touch.js";
import { view } from "./view.js";
import { canFullscreen } from "./fullscreen.js";
import * as fx from "./fx.js";
import { THEMES, themeFor } from "./themes.js";
import { makeSave, validSave, applySave, validRuns, addRun } from "./progress.js";
import { FRAMES, PRE, eventsAt, TARGET, MUZZLE, AIM, TITLE, T, FPS, stampPos } from "./intro.js";

export const G = {
  now: 0,
  screen: "intro", // "intro" | "menu" | "game" | "over"
  kills: 0, // total this run, shown on the game over screen
  combo: 0, // kills in quick succession (display only)
  comboAt: 0,
  waveFor: null, waves: [], waveI: 0, waveLeft: -1, waveAt: 0, // this level's spawn timeline (js/waves.js) and where it is
  scoresTab: "local", // high scores screen: "local" | "daily" | "global" | "goals"
  daily: null, // the day ("2026-12-20") while playing the daily run, else null
  stats: emptyStats(), // what this run has done, for achievements (js/goals.js)
  ach: cleanUnlocked(load("ach", {})), // unlocked achievements: id -> time
  life: { kills: 0, cards: [], ...load("life", {}) }, // lifetime totals kept on this device
  levelHit: false, // a hutch was hit during the current level
  toasts: [], toastCur: null, toastStart: 0, toastEnd: 0, // unlock banners waiting / showing
  offer: null, // cards offered after a level: { ids } until one is bought or skipped (js/cards.js)
  warn: null, // corners about to surge (drives the warning glow and text)
  freeze: 0, // frames of hit-stop left: the simulation holds still for a moment on a big hit
  hurtAt: -1e9, // when a hutch last took damage (red edge pulse)
  clearAt: -1e9, // when the last level was cleared (banner)
  theme: THEMES[0], // look of the current level (themes.js)
  introFrame: 0,
  introFlash: 0, // white flash 0..1, decays
  menuFade: 0, // black overlay fading out after the intro
  paused: false,
  displayBorder: false,
  currentlevel: -1,
  crateduration: 0,
  rest: -1,
  fogpos: 0,
  endtime: 0,
  opacity: 1,
  flashAmt: 0, // lightning brightness 0..1, decays
  frame: 0, // update counter (for periodic effects)
  player: null,
  hutches: [],
  egen: null,
  crates: [],
  levels: [],
  scrolling: [],
  particles: [],
  blood: [],
  currentpickup: null, // image key of the pickup banner
  fences: [],
  best: load("best", { score: 0, level: 0 }), // saved between visits
  runs: [], // best finished runs with their breakdown (filled just below)
  newBest: false, // the run that just ended beat the saved best
  bossAlert: 0, // time until which the "BOSS" warning shows
};

export const LIMITS = { top: H * 0.17, bottom: H * 0.77, left: W * 0.16, right: W * 0.82 };
const CRATES = [["life", "t_life"], ["bonuspoints", "t_ammo"], ["speedboost", "t_speedboost"], ["bang", "t_bomb"]];
export const UPGRADE_NAMES = ["Kinetic", "Power", "Tactics"];

function setupGame() {
  G.egen = new EnemyGen();
  G.player = new Player(W * 0.33, H / 2, [70, 130, 180]); // SteelBlue
  G.crates = CRATES.map(([name, text], id) => ({
    id, name, text, pos: { x: 0, y: 0 }, scale: 0.14, angle: rand() * Math.PI * 2, visible: false,
  }));
  G.levels = LEVELS.map(([n, s], i) => new Level(n, s, (i + 1) % BOSS_EVERY === 0));
  G.scrolling = ["t_desckinetic", "t_descpower", "t_desctactics"].map((t) => new Text(t, 0.8));
  G.scrolling.push(new Text("t_upgradeavailable", 0.6));
  G.fences = [
    [W * 0.15, H / 2, "fencevert"], [W * 0.85, H / 2, "fencevert"],
    [W * 0.32, H * 0.15, "fencehoriz"], [W * 0.32, H * 0.85, "fencehoriz"],
    [W * 0.65, H * 0.15, "fencehoriz"], [W * 0.65, H * 0.85, "fencehoriz"],
  ];
  G.hutches = [[0.4, 0.4], [0.4, 0.57], [0.6, 0.4], [0.6, 0.57]].map(([x, y]) => new Hutch(W * x, H * y));
  const hm = mask(img.hut);
  for (const h of G.hutches) h.mat = spriteMatrix(hm.w, hm.h, h.angle, h.scale, h.pos.x, h.pos.y);
}

// Saved progress from a previous visit (null if none). Re-read each time so it can't go stale.
export const savedProgress = () => validSave(load("progress", null), LEVELS.length);

// resume: continue from the saved level instead of level 1.
export function startGame(resume = false, daily = false) {
  const saved = resume && !daily ? savedProgress() : null;
  seedSpawns(daily ? dayKey(Date.now()) : null); // the daily run meets the same enemies for everyone that day
  G.daily = daily ? dayKey(Date.now()) : null;
  G.stats = { ...emptyStats(), lifeKills: G.life.kills, cardKinds: G.life.cards.length, level: saved ? saved.level : 0 };
  G.levelHit = false;
  setupGame();
  G.theme = THEMES[0];
  if (saved) {
    applySave(saved, G.player, G.hutches);
    G.levels[saved.level - 1].kills = G.levels[saved.level - 1].maxenemy; // so the normal level-up flow starts the saved level
  }
  fx.resetFx();
  Object.assign(G, {
    screen: "game", paused: false, displayBorder: false, blood: [], particles: [],
    kills: 0, combo: 0, comboAt: 0, clearAt: -1e9, menuFade: 1, freeze: 0, hurtAt: -1e9, warn: null, offer: null,
    currentpickup: null, currentlevel: saved ? saved.level - 1 : -1, rest: G.now + 2500,
  });
  playMusic("happygame");
}

// ---------------------------------------------------------------- achievements
const saveLife = () => save("life", G.life);

function checkGoals() {
  const ids = newlyUnlocked(G.ach, G.stats);
  if (!ids.length) return;
  for (const id of ids) { G.ach[id] = Date.now(); G.toasts.push(id); }
  save("ach", G.ach);
  playCue("upgrade 2");
}

// One unlock banner at a time, each for a few seconds.
function updateToasts() {
  if (G.toastCur && G.now > G.toastEnd) G.toastCur = null;
  if (!G.toastCur && G.toasts.length) {
    G.toastCur = G.toasts.shift();
    G.toastStart = G.now;
    G.toastEnd = G.now + 3800;
  }
}

// Saves the run's score if it beats the stored best. Called once when a run ends.
function recordBest() {
  const p = G.player;
  saveLife();
  G.newBest = false;
  if (p.score <= 0) return;
  G.newBest = p.score > (G.runs[0] ? G.runs[0].score : 0);
  G.runs = addRun(G.runs, { score: p.score, level: G.currentlevel + 1, kills: G.kills, up: p.weapon.levels(), date: Date.now() });
  G.best = { score: G.runs[0].score, level: G.runs[0].level };
  save("runs", G.runs);
  submitRun({ score: p.score, level: G.currentlevel + 1, kills: G.kills, day: G.daily });
  save("best", G.best);
}

// Called when the page goes out of view (tab switch, minimise, app switch): never lose a life while away.
export function pauseIfPlaying() {
  if (G.screen === "game") { G.paused = true; saveRun(); }
}

// Remembers the run (restarts the current level on Continue). Also called on pause and quit so a
// run abandoned mid-level, or a page closed while paused, is never lost.
function togglePause() {
  G.paused = !G.paused;
  if (G.paused) saveRun();
}

function saveRun() {
  if (G.screen === "game") saveLife();
  if (G.screen === "game" && !G.daily && G.currentlevel >= 1 && G.hutches.some((h) => h.alive)) {
    save("progress", makeSave(G.currentlevel, G.player, G.hutches));
  }
}

// Pause menu: abandon this run (it still counts for the high scores) and start again from level 1.
function restartGame() {
  recordBest();
  startGame();
}

export function backToMenu() {
  if (G.screen === "game") { saveRun(); recordBest(); }
  G.menuFade = 1;
  G.screen = "menu";
  setupGame(); // fresh field behind the menu
  G.theme = THEMES[0];
  G.endtime = G.now;
  playMusic("happymenu");
}

// ---------------------------------------------------------------- opening sequence
export function beginIntro() {
  fx.resetFx();
  setupGame(); // the menu behind the intro shows a fresh field
  G.screen = "intro";
  G.introFrame = 0;
  G.introFlash = 0;
}

export function skipIntro() {
  if (!G.player) setupGame();
  if (haunt) haunt.stop();
  haunt = null;
  G.screen = "menu";
  G.menuFade = 1;
  G.introFlash = 0;
  G.endtime = G.now;
  playMusic("happymenu");
}

let haunt = null; // the story-card soundscape, faded out if the intro is skipped
const INTRO_EVENTS = {
  haunt: () => { haunt = playHaunt(); },
  tankIn: () => playCue("rev"),
  fire: () => {
    playCue("gun2");
    fx.muzzleAt(MUZZLE.x, MUZZLE.y, AIM);
    fx.addShake(8);
  },
  hit: () => {
    fx.killFx({ tex: "chicken", value: 1 }, TARGET);
    playCue("squash");
    playCue("c2");
    fx.addShake(14);
    G.introFlash = 1;
  },
  thunder: () => playCue("thunder"),
  title: () => playCue("zombiechickens"),
  stamp: () => {
    const p = stampPos(TITLE.x, TITLE.y, TITLE.scale);
    playCue("bang");
    fx.addShake(16);
    fx.ring(p.x, p.y, 260, "255,90,60", 30);
    fx.emit("spark", p.x, p.y, 30, { colors: ["#ff6040", "#ffd080"], speed: 5, life: 26, size: 2 });
    G.introFlash = 1;
  },
};

function updateIntro() {
  const f = G.introFrame;
  const t = f / FPS - PRE; // scene time: negative during the story text
  for (const name of eventsAt(f)) INTRO_EVENTS[name]();
  if (t < T.title) loopsWant.push("rain");
  if (t > T.tankIn0) loopsWant.push(t < T.tankIn1 ? "moving" : "tank");
  if (t >= T.title) { fx.emberFx(); playMusic("happymenu"); }
  G.introFlash = G.introFlash < 0.02 ? 0 : G.introFlash * 0.9;
  if (++G.introFrame >= FRAMES) skipIntro();
}

const level = () => G.levels[G.currentlevel];

// ---------------------------------------------------------------- on-screen buttons
// Rectangles in game space, shared by render.js (drawing) and hitButton (taps/clicks).
G.runs = validRuns(load("runs", []), G.best);

export const MUTE_BUTTON = { action: "mute", x: 0, y: 0, w: 60, h: 48 };
export const FULLSCREEN_BUTTON = { action: "fullscreen", x: 0, y: 0, w: 60, h: 48 };
export const PAUSE_BUTTON = { action: "pause", x: 0, y: 0, w: 60, h: 48 };
// Top-right buttons follow the visible area (and notch safe area), so call after every resize.
export function layoutButtons() {
  const w = isTouchUI() ? 72 : 60, h = isTouchUI() ? 58 : 48, gap = w + 8;
  for (const b of [MUTE_BUTTON, FULLSCREEN_BUTTON, PAUSE_BUTTON]) { b.w = w; b.h = h; }
  MUTE_BUTTON.x = view.r - gap;
  PAUSE_BUTTON.x = view.r - gap * 2;
  FULLSCREEN_BUTTON.x = view.r - gap * 3;
  MUTE_BUTTON.y = FULLSCREEN_BUTTON.y = PAUSE_BUTTON.y = view.t + 8;
}
// High scores screen: your own runs, or (once the shared leaderboard is set up) everyone's.
// High scores tabs, in order. TODAY and GLOBAL need the leaderboard; MINE and GOALS (achievements) never do.
export const scoreTabs = () => (onlineEnabled() ? ["local", "daily", "global", "goals"] : ["local", "goals"]);

function openScores() {
  G.screen = "scores";
  setTab(G.daily && onlineEnabled() ? "daily" : "local"); // straight after a daily run, show its board
}

function setTab(tab) {
  if (!scoreTabs().includes(tab)) return;
  G.scoresTab = tab;
  if (tab === "daily" || tab === "global") loadBoard(tab);
}

function cycleTab(step) {
  const tabs = scoreTabs();
  setTab(tabs[(tabs.indexOf(G.scoresTab) + step + tabs.length) % tabs.length]);
}

// Game over: look at the high scores or go back to the menu (a tap anywhere else also goes back).
export function overButtons() {
  return [
    { action: "scores", label: "VIEW HIGH SCORES", key: "H", x: W / 2 - 350, y: 548, w: 340, h: 62 },
    { action: "menu", label: "MAIN MENU", key: "Enter", x: W / 2 + 10, y: 548, w: 340, h: 62 },
  ];
}

// Menu choices stacked in the centre: Continue (only with a save), New game, High scores (once there is one).
export function menuButtons() {
  const items = [];
  if (savedProgress()) items.push({ action: "continue", label: "CONTINUE", key: "Enter" });
  items.push({ action: "new", label: "NEW GAME", key: savedProgress() ? "N" : "Enter" });
  items.push({ action: "daily", label: "DAILY RUN", key: "D" });
  items.push({ action: "scores", label: "HIGH SCORES", key: "H" });
  const w = 380, h = 56, gap = 12;
  return items.map((it, i) => ({ ...it, x: W / 2 - w / 2, y: 310 + i * (h + gap), w, h }));
}

export function buttons() {
  const top = canFullscreen() ? [MUTE_BUTTON, FULLSCREEN_BUTTON] : [MUTE_BUTTON];
  const full = { x: view.x0, y: view.y0, w: view.w, h: view.h };
  if (G.screen === "intro") return [...top, { action: "skip", ...full }];
  if (G.screen === "menu") {
    const list = [...top, ...menuButtons()];
    if (!savedProgress()) list.push({ action: "start", ...full }); // with no save, a tap anywhere starts
    return list;
  }
  if (G.screen === "scores") {
    const names = scoreTabs(), tw = 200, tg = 10, x0 = W / 2 - (names.length * tw + (names.length - 1) * tg) / 2;
    const tabs = names.map((t, i) => ({ action: `tab_${t}`, tab: t, x: x0 + i * (tw + tg), y: 104, w: tw, h: 44 }));
    if (G.scoresTab === "global" || G.scoresTab === "daily") tabs.push({ action: "changename", x: view.l + 20, y: view.b - 68, w: 300, h: 48 });
    return [...top, ...tabs, { action: "menu", ...full }];
  }
  if (G.screen === "over") return [...top, ...overButtons(), { action: "menu", ...full }];
  const list = [...top, PAUSE_BUTTON];
  if (G.paused) { // pause menu
    const bx = W / 2 - 150, y = H / 2 - 90;
    list.push({ action: "resume", label: "RESUME", key: "P", x: bx, y, w: 300, h: 56, pm: true });
    list.push({ action: "restart", label: "RESTART", key: "R", x: bx, y: y + 66, w: 300, h: 56, pm: true });
    list.push({ action: "menu", label: "QUIT TO MENU", key: "Q", x: bx, y: y + 132, w: 300, h: 56, pm: true });
    list.push({ action: "voldown", label: "-", x: bx, y: y + 206, w: 70, h: 56, pm: true });
    list.push({ action: "volup", label: "+", x: bx + 230, y: y + 206, w: 70, h: 56, pm: true });
  }
  else if (offerOpen()) {
    const w = 300, h = 250, gap = 26, n = G.offer.ids.length, x0 = W / 2 - (n * w + (n - 1) * gap) / 2;
    G.offer.ids.forEach((id, i) => list.push({ action: `card${i}`, id, key: String(i + 1), x: x0 + i * (w + gap), y: 215, w, h, offer: true }));
    list.push({ action: "offerskip", label: "SKIP · keep your points", key: "4", x: W / 2 - 190, y: 490, w: 380, h: 52, offer: true });
  }
  return list;
}

export function hitButton(x, y) {
  const b = buttons().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  return b ? b.action : null;
}

function handleActions() {
  for (const a of takeActions()) {
    if (a === "mute") toggleMute();
    else if (a === "skip" && G.screen === "intro") skipIntro();
    else if (a === "continue" && G.screen === "menu") startGame(true);
    else if ((a === "start" || a === "new") && G.screen === "menu") startGame();
    else if (a === "scores" && (G.screen === "menu" || G.screen === "over")) openScores();
    else if (a.startsWith("tab_") && G.screen === "scores") setTab(a.slice(4));
    else if (a === "daily" && G.screen === "menu") startGame(false, true);
    else if (a === "changename" && G.screen === "scores") askName();
    else if (a === "menu" && G.screen !== "menu" && G.screen !== "intro") backToMenu();
    else if (a === "pause" && G.screen === "game") togglePause();
    else if (a === "resume" && G.screen === "game") G.paused = false;
    else if (a === "restart" && G.screen === "game" && G.paused) restartGame();
    else if (a === "voldown") nudgeVolume(-0.1);
    else if (a === "volup") nudgeVolume(0.1);
    else if (a.startsWith("card") && G.screen === "game" && !G.paused) pickCard(Number(a.slice(4)));
    else if (a === "offerskip" && G.screen === "game" && !G.paused) skipOffer();
  }
}

// ---------------------------------------------------------------- player control
// The card offer is shown once the LEVEL COMPLETE banner has gone.
export const offerOpen = () => !!G.offer && G.now > G.clearAt + 2600;

function pickCard(i) {
  if (!offerOpen() || G.paused || G.offer.picked) return;
  const id = G.offer.ids[i];
  if (!id || !applyCard(id, G.player, G.hutches)) { // can't afford it: a dull thud and a red flash on the card
    playCue("squash");
    if (id) G.offer.denied = { i, at: G.now };
    return;
  }
  playCue("upgrade");
  if (!G.life.cards.includes(id)) { G.life.cards.push(id); saveLife(); }
  G.stats.cardKinds = G.life.cards.length;
  checkGoals();
  const stat = ["kinetic", "power", "tactics"].indexOf(id);
  if (stat >= 0) { playCue(id); G.scrolling[stat].show(G.now, 3000); }
  G.offer.picked = { i, at: G.now }; // the chosen card flashes for a moment, then the offer closes (updateOffer)
}

function updateOffer() {
  if (G.offer && G.offer.picked && G.now > G.offer.picked.at + 450) closeOffer();
}

function skipOffer() {
  if (offerOpen()) closeOffer();
}

function closeOffer() {
  G.offer = null;
  G.rest = Math.max(G.rest, G.now + 2500); // leave time for the next LEVEL pop-up
}

const KEYS = {
  up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"], left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"],
  turretL: ["KeyN", "KeyQ", "Comma"], turretR: ["KeyM", "KeyE", "Period"],
  fire: ["Space", "ShiftRight", "ShiftLeft", "KeyF", "Slash"],
  upgrade: [["Digit1", "Numpad1"], ["Digit2", "Numpad2"], ["Digit3", "Numpad3"]],
};
let wasUp = false;
let analogMoving = false;

function keyboardControl(p) {
  if (down(...KEYS.up) && !wasUp) playCue("rev");
  wasUp = down(...KEYS.up);
  if (down(...KEYS.up)) p.speed += 0.06;
  if (down(...KEYS.down)) p.speed -= 0.3;
  if (down(...KEYS.left)) { p.angle -= 0.04; p.turretAngle -= 0.04; }
  if (down(...KEYS.right)) { p.angle += 0.04; p.turretAngle += 0.04; }
  if (down(...KEYS.turretL)) p.turretAngle -= 0.03;
  if (down(...KEYS.turretR)) p.turretAngle += 0.03;
  for (let i = 0; i < 3; i++) if (released(...KEYS.upgrade[i])) pickCard(i);
  if (released("Digit4", "Numpad4", "Enter")) skipOffer();
  return down(...KEYS.fire);
}

// Analog input from a gamepad or the touch sticks. Move points the tank and sets its speed
// (the original's Xbox code); letting go stops the tank. Aim points the turret.
function analogControl(p) {
  const gp = pad(0);
  let move = stickVector(touch.move);
  let aim = stickVector(touch.aim);
  let fire = touch.aim.id !== null;
  if (gp) {
    const [lx = 0, ly = 0, rx = 0, ry = 0] = gp.axes;
    if (!move && Math.hypot(lx, ly) > 0.25) move = { x: lx, y: ly };
    if (!aim && Math.hypot(rx, ry) > 0.5) aim = { x: rx, y: ry };
    fire = fire || (gp.buttons[7] && gp.buttons[7].value > 0.1) || padDown(0, 5);
    [2, 3, 1].forEach((b, u) => { if (padReleased(0, b)) pickCard(u); }); // X, Y, B pick a card
    if (padReleased(0, 0)) skipOffer(); // A skips
  }
  const mag = move ? Math.min(1, Math.hypot(move.x, move.y)) : 0;
  if (mag > 0.25) {
    const a = Math.atan2(move.x, -move.y);
    p.turretAngle += a - p.angle;
    p.angle = a;
    p.speed = mag * p.maxspeed;
    analogMoving = true;
  } else if (analogMoving) {
    p.speed = 0;
    analogMoving = false;
  }
  if (aim && Math.hypot(aim.x, aim.y) > 0.3) p.turretAngle = Math.atan2(aim.x, -aim.y);
  return fire;
}

function controlPlayer() {
  const p = G.player;
  loopsWant.push(Math.abs(p.speed) < 1 ? "tank" : "moving");
  const fireKey = keyboardControl(p);
  const fireAnalog = analogControl(p);
  if ((fireKey || fireAnalog) && p.fire(G.now)) {
    playCue(p.weapon.shootsnd, 0.08);
    fx.muzzleFx(p);
    p.recoil = 5;
  }
  p.speed = clamp(p.speed, -1, p.maxspeed);
}

// ---------------------------------------------------------------- level flow
function manageGame() {
  if (G.hutches.every((h) => !h.alive)) {
    if (G.daily) { G.stats.dailyDone = true; checkGoals(); } else save("progress", null);
    recordBest();
    G.menuFade = 1;
    G.screen = "over";
    G.endtime = G.now;
    playMusic("happymenu");
    return;
  }
  const lvl = level();
  if (G.currentlevel < 0 || (lvl.done && !G.egen.enemies.some((e) => e && e.alive))) { // (a level is not over while splitter chicks are still running)
    G.warn = null;
    if (G.rest === -1) {
      G.rest = G.now + 5000;
      playCue("levelup");
      G.clearAt = G.now;
      fx.confettiFx(W, H);
      if (G.currentlevel >= 0) {
        G.stats.cleanStreak = G.levelHit ? 0 : G.stats.cleanStreak + 1;
        checkGoals();
        const ids = drawCards(G.player, G.hutches);
        if (ids.length) G.offer = { ids };
      }
    } else if (G.rest < G.now) {
      if (G.offer) {
        if (G.offer.picked) return; // the chosen card is still flashing
        if (G.offer.ids.some((id) => cardInfo(id, G.player, G.hutches).affordable)) return; // wait for a choice
        G.offer = null; // nothing affordable: carry on, keep the points
      }
      G.rest = -1;
      if (G.currentlevel < G.levels.length - 1) G.currentlevel++;
      else G.levels[G.currentlevel] = new Level(lvl.maxenemy, lvl.enemyspeed); // last level repeats
      G.egen.setupEnemies(level().maxenemy, level().enemyspeed);
      G.theme = themeFor(G.currentlevel, level().bossAt >= 0);
      G.levelHit = false;
      G.stats.level = Math.max(G.stats.level, G.currentlevel + 1);
      checkGoals();
      if (G.currentlevel >= 1 && !G.daily) save("progress", makeSave(G.currentlevel, G.player, G.hutches));
    }
  } else {
    spawnWaves(lvl);
  }
}

function startWaves(lvl) {
  G.waveFor = lvl; // plans are per Level object, so any way of entering a level (resume, restart, repeat) starts fresh
  G.waves = planWaves(G.currentlevel, lvl.maxenemy);
  G.waveI = 0;
  G.waveLeft = -1;
  G.waveAt = G.now + 1500;
  G.warn = null;
}

// Walks the level's timeline: a calm group trickles out in chunks, a surge arrives all at once
// (after a warning horn), then a pause before the next group. See js/waves.js for the plan.
function spawnWaves(lvl) {
  if (G.waveFor !== lvl) startWaves(lvl);
  G.egen.levelIndex = G.currentlevel;
  const w = G.waves[G.waveI];
  G.warn = null;
  if (!w) return;
  if (G.waveLeft < 0) {
    if (G.waveAt > G.now + 1500 && !G.egen.enemies.some((e) => e && e.alive)) G.waveAt = G.now + 1500; // field is clear: no dead time
    if (w.kind === "surge" && G.now >= G.waveAt - 1500) {
      G.warn = w.corners;
    }
    if (G.now < G.waveAt) return;
    G.waveLeft = w.count;
  }
  const chunk = w.kind === "surge" ? G.waveLeft : Math.max(1, Math.ceil(w.count / 12));
  let spawned = 0;
  for (let i = 0; i < chunk && lvl.currentenemy < lvl.maxenemy; i++) {
    const boss = lvl.currentenemy === lvl.bossAt;
    const corner = w.corners ? w.corners[srandInt(w.corners.length)] : null;
    const e = G.egen.spawnOne(boss, Math.floor(G.currentlevel / BOSS_EVERY), boss ? null : corner);
    if (!e) break; // no free slot: try again shortly instead of losing this spawn (or the boss)
    lvl.currentenemy++;
    spawned++;
    if (e.boss) {
      e.born = G.now;
      G.bossAlert = G.now + 3000;
      fx.addShake(6);
      playCue("siren");
    }
  }
  G.waveLeft -= spawned;
  if (G.waveLeft <= 0) {
    G.waveI++;
    G.waveLeft = -1;
    G.waveAt = G.now + (w.kind === "surge" ? 5000 : 3500);
  } else {
    G.waveAt = G.now + (spawned ? 500 : 100);
  }
}

function moveAll() {
  const p = G.player;
  p.pos.x += Math.sin(p.angle) * p.speed;
  p.pos.y -= Math.cos(p.angle) * p.speed;
  clampToPen(p); // the fences stop the tank (not the shells)
  p.sight.x = p.pos.x + Math.sin(p.turretAngle) * 250;
  p.sight.y = p.pos.y - Math.cos(p.turretAngle) * 250;
  p.recoil *= 0.8;
  p.tread += p.speed;
  if (Math.abs(p.speed) > 0.3 && G.frame % 6 === 0) { // two tread marks per step, either side of the hull
    const nx = Math.cos(p.angle) * 17, ny = Math.sin(p.angle) * 17;
    fx.track(p.pos.x - nx, p.pos.y - ny, p.angle);
    fx.track(p.pos.x + nx, p.pos.y + ny, p.angle);
  }
  if (p.speed > 0.5 && G.frame % Math.max(2, Math.round(7 - p.speed * 1.5)) === 0) fx.dustFx(p);
  for (const h of G.hutches) {
    if (h.hit > 0) h.hit--;
    if (h.alive && h.lives <= 2 && G.frame % 20 === 0) fx.hutchSmokeFx(h);
  }
  for (const e of G.egen.enemies) {
    if (!e || !e.alive) continue;
    e.age++;
    if (e.flash > 0) e.flash--;
    if (e.boss && e.lives < e.maxLives / 2 && G.frame % 8 === 0) fx.puff(e.pos.x + (rand() - 0.5) * 40, e.pos.y + (rand() - 0.5) * 40, { r: 10, life: 50, a: 0.3, grow: 0.5, color: "50,45,45" });
    const z = zigStep(e);
    e.pos.x += Math.sin(e.angle) * e.speed + Math.cos(e.angle) * z;
    e.pos.y += -Math.cos(e.angle) * e.speed + Math.sin(e.angle) * z;
    const m = mask(img[e.tex]);
    e.mat = spriteMatrix(m.w, m.h, e.angle, e.scale, e.pos.x, e.pos.y);
  }
  for (const s of p.projectiles) {
    if (!s.alive) continue;
    if (G.now - s.birthtime >= s.maxage) {
      s.alive = false;
      addExplosion(s.pos, 3, 10, 1000, "eggsplat");
      continue;
    }
    s.pos.x += Math.sin(s.angle) * s.speed;
    s.pos.y -= Math.cos(s.angle) * s.speed;
    if (s.pos.y > view.y1 || s.pos.x < view.x0 || s.pos.x > view.x1 || s.pos.y < view.y0) s.alive = false;
  }
}

function expireBanners() {
  for (const t of G.scrolling) if (t.deathtime < G.now) t.visible = false;
}

// ---------------------------------------------------------------- collisions
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
const inField = (e) => !(e.pos.y > LIMITS.bottom || e.pos.x < LIMITS.left || e.pos.x > LIMITS.right || e.pos.y < LIMITS.top);

function dropCrate(pos, prob) {
  const x = randInt(100);
  const c = G.crates[randInt(G.crates.length)];
  if (x > 100 - prob) {
    c.pos = crateSpot(pos);
    c.visible = true;
  }
}

// Bookkeeping shared by every way an enemy can die: stats, combo and a fading corpse.
function markKill(e) {
  G.kills++;
  G.combo = G.now - G.comboAt < 1600 ? G.combo + 1 : 1;
  G.comboAt = G.now;
  fx.corpse(e);
  G.life.kills++;
  G.stats.lifeKills = G.life.kills;
  G.stats.maxCombo = Math.max(G.stats.maxCombo, G.combo);
  if (e.boss) {
    G.stats.bossKills++;
    if (G.now - (e.born ?? G.now) < 20000) G.stats.fastBoss = true;
  }
  checkGoals();
}

// Chicks from a splitter are extra: only the level's own enemies count towards finishing it.
function countKill(e) {
  if (!e.bonus) level().killEnemy();
}

function enemyKilled(e, sound, hit, crateChance) {
  playCue(sound, 0.12);
  G.freeze = Math.max(G.freeze, hitStop(e));
  markKill(e);
  const mult = comboMultiplier(G.combo);
  fx.killFx(mult > 1 ? { ...e, value: e.value * mult } : e, hit);
  G.player.points += e.value; // upgrade points are never multiplied
  G.player.score += e.value * mult;
  countKill(e);
  if (e.split && !e.boss) { // a splitter bursts into chicks
    const kids = G.egen.spawnChicks(e);
    for (const c of kids) { const m = mask(img[c.tex]); c.mat = spriteMatrix(m.w, m.h, c.angle, c.scale, c.pos.x, c.pos.y); }
    fx.ring(e.pos.x, e.pos.y, 90, "190,120,255", 22);
  }
  if (inField(e)) dropCrate(hit, e.boss ? 100 : crateChance); // bosses always drop a crate
}

// Every live shell can hit one enemy per update (the original stopped at one hit per frame).
function shellCollisions() {
  const p = G.player;
  const enemies = G.egen.enemies;
  for (const s of p.projectiles) {
    if (!s.alive) continue;
    const sm = mask(img[s.tex]);
    const shellMat = spriteMatrix(sm.w, sm.h, s.angle, s.scale, s.pos.x, s.pos.y);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || !e.alive || !near(e.pos, s.pos, 30)) continue;
      const hit = texturesCollide(mask(img[e.tex]), e.mat, sm, shellMat);
      if (!hit) continue;
      const sound = G.egen.hitEnemy(i, s.dmg);
      if (sound) {
        enemyKilled(e, sound, hit, 15);
        s.passthrough--;
      } else {
        s.alive = false;
        e.flash = 6;
        fx.hitFx(hit);
      }
      if (s.passthrough <= 0) s.alive = false;
      splashBurst(hit, s, e);
      playCue(s.hitsnd, 0.1);
      addExplosion(hit, 5, 30, 1000, "exp");
      addBlood(hit, "blood", 5000);
      break;
    }
  }
}

// Splash card: a shell that hits also hurts the chickens around the impact.
function splashBurst(at, s, target) {
  const r = splashRadius(G.player);
  if (!r) return;
  const enemies = G.egen.enemies;
  const n = enemies.length; // chicks from a splitter killed here are added after this point
  for (let j = 0; j < n; j++) {
    const o = enemies[j];
    if (!o || !o.alive || o === target || !near(o.pos, at, r)) continue;
    const snd = G.egen.hitEnemy(j, splashDamage(s.dmg));
    if (snd) enemyKilled(o, snd, o.pos, 15);
    else o.flash = 6;
  }
  fx.ring(at.x, at.y, r, "255,190,90", 16);
}

// The tank squashes chicks it drives over.
function crushCollisions(playerMat) {
  const p = G.player;
  const pm = mask(img.base);
  G.egen.enemies.forEach((e, i) => {
    if (!e || !e.alive || !e.squashable || !near(e.pos, p.pos, 70)) return;
    const hit = texturesCollide(mask(img[e.tex]), e.mat, pm, playerMat);
    if (!hit) return;
    enemyKilled(e, G.egen.killEnemy(i), hit, 10);
    fx.crushFx(e, hit);
    playCue("squash");
    addBlood(hit, "blood", 5000);
  });
}

function crateCollisions(playerMat) {
  const p = G.player;
  const cm = mask(img.crate);
  for (const c of G.crates) {
    if (!c.visible || !near(c.pos, p.pos, 40)) continue;
    const hit = texturesCollide(cm, spriteMatrix(cm.w, cm.h, c.angle, c.scale, c.pos.x, c.pos.y), mask(img.base), playerMat);
    if (!hit) continue;
    crateAction(c);
    fx.pickupFx(hit);
    addExplosion(hit, 10, 200, 4000, "pickup");
    G.crateduration = G.now + 5000;
  }
}

function crateAction(c) {
  const p = G.player;
  playCue("pickup");
  playCue(c.name);
  c.visible = false;
  G.currentpickup = c.text;
  if (c.id === 0) for (const h of G.hutches) { if (h.alive) h.lives++; }
  else if (c.id === 1) { p.points += 50; p.score += 50; }
  else if (c.id === 2) p.incmax();
  else if (c.id === 3) {
    for (const e of G.egen.enemies) {
      if (e && e.alive && rand() > 0.33) {
        if (e.boss && (e.lives -= 5) > 0) continue; // a bomb only wounds a boss
        e.alive = false;
        markKill(e);
        addExplosion(e.pos, 5, 20, 500, "exp");
        addBlood(e.pos, "blood", 5000);
        countKill(e);
      }
    }
    addExplosion(c.pos, 3, 50, 4000, "exp");
    fx.bombFx(c.pos);
  }
}

// Enemies reaching a hutch cost it a life. The original offsets the enemy by (+20, -10) here.
function hutchCollisions() {
  const hm = mask(img.hut);
  G.egen.enemies.forEach((e, i) => {
    if (!e || !e.alive) return;
    for (const h of G.hutches) {
      if (!h.alive || !near(e.pos, h.pos, 90)) continue;
      const m = mask(img[e.tex]);
      const em = spriteMatrix(m.w, m.h, e.angle, e.scale, Math.trunc(e.pos.x) + 20, Math.trunc(e.pos.y) - 10);
      const hit = texturesCollide(m, em, hm, h.mat);
      if (!hit) continue;
      G.egen.killEnemy(i);
      countKill(e);
      if (!h.loseLife(e.damage)) { // a shield took the hit
        fx.ring(hit.x, hit.y, 110, "120,200,255", 24);
        fx.addShake(3);
        playCue("squash");
        return;
      }
      h.hit = 12;
      G.levelHit = true;
      fx.hutchHitFx(hit);
      G.freeze = Math.max(G.freeze, 3);
      G.hurtAt = G.now;
      G.combo = 0; // losing a hutch life breaks the streak
      if (!h.alive) fx.hutchDestroyedFx(h);
      playCue("bang", 0.1);
      addExplosion(hit, 10, 25, 2000, "huthit");
      return;
    }
  });
}

function keepPlayerInField() {
  const p = G.player.pos;
  G.displayBorder = true;
  if (p.y > LIMITS.bottom) p.y--;
  else if (p.x < LIMITS.left) p.x++;
  else if (p.x > LIMITS.right) p.x--;
  else if (p.y < LIMITS.top) p.y++;
  else G.displayBorder = false;
  if (G.displayBorder) G.player.speed = 0;
}

function removeEscapedEnemies() {
  G.egen.enemies.forEach((e, i) => {
    const m = 140; // enemies spawn 30 outside the view; they are dropped once well past an edge
    if (e && e.alive && (e.pos.y > view.y1 + m || e.pos.x < view.x0 - m || e.pos.x > view.x1 + m || e.pos.y < view.y0 - m)) {
      G.egen.killEnemy(i);
      countKill(e);
    }
  });
}

function collisions() {
  const p = G.player;
  const pm = mask(img.base);
  const playerMat = spriteMatrix(pm.w, pm.h, p.angle, p.scale, p.pos.x, p.pos.y);
  shellCollisions();
  crushCollisions(playerMat);
  keepPlayerInField();
  removeEscapedEnemies();
  crateCollisions(playerMat);
  hutchCollisions();
  if (G.currentpickup && G.crateduration < G.now) G.currentpickup = null;
}

// ---------------------------------------------------------------- effects
export function addBlood(p, tex, age) {
  G.blood.push({ age, deathtime: G.now + age, x: p.x, y: p.y, angle: rand() * Math.PI * 2, scale: rand() * 2 + 1, tex });
}

function addExplosion(pos, n, size, maxAge, tex) {
  if (tex === "exp" || tex === "pickup") fx.explosionLight(pos, size, maxAge, tex);
  for (let i = 0; i < n; i++) {
    const d = rand() * size * 2;
    const a = randInt(360) * DEG;
    G.particles.push({
      ox: pos.x, oy: pos.y, x: pos.x, y: pos.y, dx: Math.cos(a) * d, dy: Math.sin(a) * d,
      birth: G.now, maxAge, scaling: 0.25, alpha: 1, tex, spin: rand() * Math.PI * 2,
    });
  }
}

// Particles decelerate to a stop at the end of their life (acceleration = -direction).
function updateParticles() {
  prune(G.particles, (p) => G.now - p.birth <= p.maxAge);
  for (const p of G.particles) {
    const r = (G.now - p.birth) / p.maxAge;
    const k = r - 0.5 * r * r;
    p.x = p.ox + p.dx * k;
    p.y = p.oy + p.dy * k;
    p.alpha = 1 - r;
    p.scaling = (50 + Math.hypot(p.dx, p.dy) * k) / 200;
  }
}

function updateFog() {
  if (G.opacity <= 0.4) G.fogpos = 0;
  else G.fogpos += 0.25;
}

// Looping sounds wanted this update (engine from the intro and the player's controls, rain).
let loopsWant = [];

// ---------------------------------------------------------------- main update
export function update() {
  G.now += STEP;
  loopsWant = [];
  G.frame++;
  layoutButtons(); // touch mode changes the button sizes
  handleActions();
  if (released("KeyX")) toggleMute();
  if (released("Escape") || padReleased(0, 8)) {
    if (G.screen === "intro") skipIntro();
    else if (G.screen === "game") togglePause(); // Esc opens and closes the pause menu
    else if (G.screen !== "menu") backToMenu();
  }
  if (G.screen === "game" && G.paused) { // pause menu keys
    if (released("KeyQ")) backToMenu();
    else if (released("KeyR")) restartGame();
  }
  if (released("Minus", "NumpadSubtract")) nudgeVolume(-0.1);
  if (released("Equal", "NumpadAdd")) nudgeVolume(0.1);
  if (G.screen !== "intro" && rand() > 1 - 0.001 * (G.screen === "game" ? G.theme.storm : 1)) {
    G.flashAmt = 1;
    playCue("thunder");
  }
  G.flashAmt = G.flashAmt < 0.02 ? 0 : G.flashAmt * 0.88;
  fx.updateFx();
  // Fade the field in and out around level changes (OPACITY in the original).
  G.opacity = G.screen === "game" ? Math.abs(1 - (G.rest - G.now) / 2500) + 0.3 : G.opacity;

  G.menuFade = G.menuFade < 0.02 ? 0 : G.menuFade - 0.04;
  if (G.screen === "intro") {
    if (released("Enter", "Space") || padReleased(0, 0) || padReleased(0, 9)) skipIntro();
    else updateIntro();
  } else if (G.screen !== "game") {
    updateFog();
    playMusic("happymenu");
    const go = released("Enter", "Space") || padReleased(0, 9) || padReleased(0, 0);
    if (G.screen === "menu") {
      const saved = savedProgress();
      if (saved && (go || released("KeyC") || padReleased(0, 3))) startGame(true); // Enter resumes when there is a save
      else if (saved && released("KeyN")) startGame();
      else if (!saved && go) startGame();
      else if (released("KeyH")) openScores();
      if (G.screen === "menu" && released("KeyD")) startGame(false, true);
    } else if (G.screen === "scores") {
      if (released("KeyG")) setTab("global");
      else if (released("KeyL")) setTab("local");
      else if (released("ArrowRight")) cycleTab(1);
      else if (released("ArrowLeft")) cycleTab(-1);
      else if (go) backToMenu();
    } else if (G.screen === "over" && released("KeyH")) openScores();
    else if (go) backToMenu();
    fx.emberFx();
    if (rand() < 0.05) addBlood({ x: view.x0 + rand() * view.w, y: view.y0 + rand() * view.h }, "blood", 5000);
  } else {
    if (released("KeyP") || padReleased(0, 9)) togglePause();
    if (!G.paused && G.freeze > 0) {
      G.freeze--; // hit-stop: hold the frame (loops keep playing)
      loopsWant.push("rain");
    } else if (!G.paused) {
      playMusic("happygame");
      controlPlayer();
      manageGame();
      moveAll();
      updateFog();
      expireBanners();
      updateToasts();
      updateOffer();
      collisions();
      updateParticles();
      loopsWant.push("rain");
      if (rand() < 0.5) addBlood({ x: view.x0 + rand() * view.w, y: view.y0 + rand() * view.h }, "rain", 1000);
    }
  }
  prune(G.blood, (b) => b.deathtime >= G.now);
  setLoops(loopsWant); // empty whenever nothing asks: menus, pause, game over
}

export { COST };
