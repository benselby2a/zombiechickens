// All drawing (BirdSwatter.cs Draw and helpers) plus the on-screen controls. Reads G, never writes
// game rules. Effects layers are in render_fx.js. World coordinates; the transform maps the
// visible area (see view.js) to the whole canvas. UI anchors to view.l/r/t/b (inside safe areas).
import { W, H, DEG, FONT, SMALL_FONT, BIG_FONT, SCALE, clamp01, half } from "./config.js";
import { img, tinted } from "./assets.js";
import { G, overButtons, overReady, scoreTabs, buttons, UPGRADE_NAMES, COST, MUTE_BUTTON, FULLSCREEN_BUTTON, menuButtons, savedProgress } from "./game.js";
import { isMuted, getVolume } from "./audio.js";
import { touch, STICK_RADIUS, isTouchUI } from "./touch.js";
import { view } from "./view.js";
import { FX } from "./fx.js";
import { canFullscreen, isFullscreen } from "./fullscreen.js";
import * as rfx from "./render_fx.js";
import { drawEdgeDecor } from "./render_edge.js";
import { comboMultiplier } from "./entities.js";
import { enabled as onlineEnabled, board, playerName, loadBoard } from "./online.js";
import { themeFor } from "./themes.js";
import { VERSION } from "./version.js";
import { drawTankEyes } from "./tank_art.js";
import { initRenderIntro, drawIntro, drawTitle } from "./render_intro.js";

let ctx;
export function initRender(canvas) {
  ctx = canvas.getContext("2d");
  rfx.initRenderFx(canvas);
  initRenderIntro(canvas);
}

// ---------------------------------------------------------------- primitives
function sprite(image, x, y, angle, ox, oy, scale, alpha = 1, flip = false) {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.drawImage(image, -ox, -oy);
  ctx.restore();
}

const centred = (image, x, y, scale, alpha = 1, angle = 0) =>
  sprite(image, x, y, angle, half(image.width), half(image.height), scale, alpha);

function text(str, x, y, colour, { font = SMALL_FONT, alpha = 1, align = "left", shadow = true, stroke = null, baseline = "top" } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = font;
  ctx.textBaseline = baseline;
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  if (stroke) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = stroke;
    ctx.strokeText(str, x, y);
  } else if (shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 4;
  }
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function roundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

const panel = (x, y, w, h) => roundRect(x, y, w, h, 14, "rgba(8,12,30,0.55)", "rgba(255,255,255,0.22)");

// ---------------------------------------------------------------- shared layers
function drawBlood() {
  for (const b of G.blood) sprite(img[b.tex], b.x, b.y, b.angle, 25, 25, b.scale, (b.deathtime - G.now) / b.age);
}

// Drifting fog. In play it is capped lower and sits under the lighting so lights cut through it.
// Between levels a wall of fog rolls across the field from right to left, hiding nearly everything as it
// passes: it is thickest over the whole screen at the moment the theme changes (5000 ms after the clear).
const FOG_PASS = { start: 2000, peak: 5000, end: 7400 }; // ms after the level was cleared
// The fog picture with its left and right edges faded out, so stacked wisps show no vertical seams.
let softFog = null;
function softFogImage() {
  if (softFog) return softFog;
  const base = tinted(img.fog, 0.88, 0.9, 0.94);
  const c = document.createElement("canvas");
  c.width = base.width; c.height = base.height;
  const x = c.getContext("2d");
  x.drawImage(base, 0, 0);
  const g = x.createLinearGradient(0, 0, c.width, 0);
  for (let i = 0; i <= 12; i++) { const t = i / 12, e = Math.min(t, 1 - t) / 0.3, v = Math.min(1, e); g.addColorStop(t, `rgba(0,0,0,${v * v * (3 - 2 * v)})`); }
  x.globalCompositeOperation = "destination-in";
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  return (softFog = c);
}

function drawFogPass() {
  if (G.screen !== "game" || G.currentlevel < 0) return;
  const age = G.now - G.clearAt;
  if (age < FOG_PASS.start || age > FOG_PASS.end) return;
  const ease = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); }; // smoothstep: no sharp start or stop
  const w = view.w, half = 1.1 * w; // the wall is 2.2 screens wide, so at its centre the whole view is inside it
  const cx = (view.x0 + view.x1) / 2;
  const k = age < FOG_PASS.peak ? 1 - (age - FOG_PASS.start) / (FOG_PASS.peak - FOG_PASS.start) : -(age - FOG_PASS.peak) / (FOG_PASS.end - FOG_PASS.peak);
  const x = cx + Math.sign(k) * ease(Math.abs(k)) * (0.5 * w + half); // wall centre: right of the screen, then centred, then gone to the left
  const fade = ease(age - FOG_PASS.start < 1500 ? (age - FOG_PASS.start) / 1500 : 1) * ease((FOG_PASS.end - age) / 1500); // fades up and down overall
  const g = ctx.createLinearGradient(x - half, 0, x + half, 0);
  for (let i = 0; i <= 16; i++) { // a smooth bell across the wall instead of straight ramps
    const t = i / 16, edge = ease(Math.min(t, 1 - t) / 0.3);
    g.addColorStop(t, `rgba(205,214,224,${0.66 * edge * fade})`);
  }
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  const fog = softFogImage(); // wisps riding the front and the body of the wall
  for (const off of [-0.85, -0.45, 0, 0.45, 0.85]) {
    ctx.globalAlpha = (off === 0 ? 0.6 : 0.5) * fade;
    centred(fog, x + off * w, H / 2 + 40 * Math.sin(G.now / 700 + off * 5), 7);
  }
  ctx.restore();
}

function drawFog(max = 1) {
  centred(tinted(img.fog, 0.8, 0.8, 0.8), view.x1 - G.fogpos, H / 2, 7, Math.min(max, G.opacity - 0.4));
}

// The creature that slowly grows across the menu / game over screens.
function drawGrowingCreature(tex) {
  const t = G.now - G.endtime;
  sprite(tex, view.x1 - (t * 20) / W + 20, view.y1 - (t * 10) / H + 20, 270 * DEG, half(tex.width), half(tex.height), Math.min(t / 6000, 4));
}

function backdrop() {
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
}

// One short row of labelled controls instead of a paragraph.
function controlsStrip() {
  const cells = isTouchUI()
    ? [["DRIVE", "left stick"], ["AIM + FIRE", "right stick"], ["UPGRADES", "tap the buttons"]]
    : [["DRIVE", "WASD / arrows"], ["FIRE", "Space"], ["AIM", "Q E  or  N M"], ["UPGRADES", "1  2  3"], ["PAUSE", "P / Esc"]];
  const w = 1000, x0 = W / 2 - w / 2, cw = w / cells.length, y = 590;
  roundRect(x0 - 10, y - 12, w + 20, 72, 14, "rgba(0,0,0,0.5)", "rgba(255,255,255,0.15)");
  cells.forEach(([k, v], i) => {
    const cx = x0 + cw * (i + 0.5);
    text(k, cx, y - 4, "#ffc864", { align: "center", font: `15px ${FONT}`, shadow: false });
    text(v, cx, y + 20, "white", { align: "center", font: `22px ${FONT}`, shadow: false });
  });
}

// A big menu-style button (main = the orange default choice).
function drawChoice(b, main, label, size = 28) {
  if (b.h > 60) size *= 1.4; // the bigger portrait menu buttons
  roundRect(b.x, b.y, b.w, b.h, 14, main ? "rgba(255,140,30,0.92)" : "rgba(16,16,26,0.94)", main ? "white" : "rgba(255,255,255,0.45)");
  const mid = b.y + b.h / 2 + 1; // text is centred vertically in every button
  text(label, b.x + b.w / 2, mid, "white", { font: `${size}px ${FONT}`, align: "center", baseline: "middle" });
  if (!isTouchUI()) text(b.key, b.x + b.w - 14, mid + 2, "rgba(255,255,255,0.6)", { align: "right", font: `15px ${FONT}`, shadow: false, baseline: "middle" });
}

function drawTab(b, label, on) {
  roundRect(b.x, b.y, b.w, b.h, 12, on ? "rgba(255,140,30,0.92)" : "rgba(16,16,26,0.85)", on ? "white" : "rgba(255,255,255,0.45)");
  text(label, b.x + b.w / 2, b.y + b.h / 2 + 1, "white", { font: `24px ${FONT}`, align: "center", baseline: "middle" });
}

// ---------------------------------------------------------------- screens
// Menu toast: the top global score and who set it. Slides in 1.5 s after the menu opens, stays 6 s.
let toastT0 = 0, toastLast = 0, toastDone = false, toastShown = false; // once per page load
function drawTopScoreToast() {
  if (toastDone) return;
  const now = Date.now();
  if (now - toastLast > 500) { // the menu was just opened
    if (toastShown) { toastDone = true; return; } // it already played once
    toastT0 = now;
  }
  toastLast = now;
  loadBoard();
  const top = board.rows[0];
  if (!top) return;
  const t = (now - toastT0) / 1000 - 1.5; // 0.5 s down, 3 s hold, 0.5 s back up
  if (t > 4) toastDone = true;
  if (t >= 0) toastShown = true;
  if (t < 0 || t > 4) return;
  const k = Math.min(t / 0.5, (4 - t) / 0.5, 1), e = k * k * (3 - 2 * k);
  const w = 360, h = 70, x = W / 2 - w / 2, y = view.t + 12 - (1 - e) * (h + 30);
  ctx.save();
  roundRect(x, y, w, h, 12, "rgba(20,24,36,0.9)", "rgba(255,208,64,0.9)");
  text("HIGHEST SCORE", x + 16, y + 8, "#ffd040", { font: `bold 16px ${FONT}` });
  text(`${top.score}  ·  ${top.name}`, x + 16, y + 30, "#ffffff", { font: `bold 30px ${FONT}` });
  ctx.restore();
}

function drawMenu() {
  const pulse = (view.w < W ? 1.45 : 1.8) * (1 + 0.02 * Math.sin(G.now / 400));
  drawTitle(W / 2, 120, pulse, 1, Infinity, true);
  if (G.best.score > 0) text(`BEST  ${G.best.score}  ·  LEVEL ${G.best.level}`, W / 2, 262, "#ffe0a0", { align: "center", font: `24px ${FONT}` });
  const saved = savedProgress();
  for (const b of menuButtons()) {
    const main = b.action === "continue" || (b.action === "new" && !saved);
    drawChoice(b, main, b.action === "continue" ? `CONTINUE · LEVEL ${saved.level + 1}` : b.label, b.action === "continue" ? 24 : 28);
  }
  drawTopScoreToast();
  controlsStrip();
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (isTouchUI() && !standalone) {
    text("Tip: Share > Add to Home Screen hides Safari's bars", W / 2, 662, "rgba(255,224,160,0.8)", { align: "center", font: `16px ${FONT}`, shadow: false });
  }
  const when = new Date(VERSION.time).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  text(`v${VERSION.build} (after ${VERSION.base})  ${when}`, view.l + 14, view.b - 24, "rgba(255,255,255,0.45)", { font: `14px ${FONT}`, shadow: false });
  text("Coding: Ben Selby, Sound Effects: Tareq, Owen + Louise, Textures: Owen", W / 2, view.b - 34, "#ff6060", { align: "center" });
}

// The menu sits in the game's own world: the dusk field with its hutches, an idling tank and
// zombie chickens wandering past, under rain, fog and the same lighting.
const WANDERERS = [
  { tex: "chicken", y: 0.12, v: 34, k: 0 }, { tex: "chick", y: 0.9, v: 52, k: 1.7 }, { tex: "chicken", y: 0.78, v: -30, k: 3.1 },
  { tex: "chick", y: 0.28, v: -58, k: 4.4 }, { tex: "chicken", y: 0.5, v: 26, k: 5.2 }, { tex: "chick", y: 0.62, v: 44, k: 6.0 },
];
function drawWanderers() {
  const span = view.w + 240;
  WANDERERS.forEach((c, i) => {
    const t = G.now / 1000;
    const off = (((c.v * t + i * 331) % span) + span) % span;
    const x = c.v > 0 ? view.x0 - 120 + off : view.x1 + 120 - off;
    const y = view.y0 + c.y * view.h;
    const quick = c.tex === "chick";
    const w = Math.sin(t * (quick ? 8 : 4.4) + c.k);
    const im = img[c.tex];
    const angle = (c.v > 0 ? Math.PI / 2 : (3 * Math.PI) / 2) + w * (quick ? 0.06 : 0.1);
    const scale = (quick ? 0.3 : 0.6) * SCALE * (1 + (quick ? 0.1 : 0.045) * w);
    ctx.save();
    rfx.shadow(x + 8, y + 10, quick ? 22 : 34, quick ? 14 : 20, 0, 0.8);
    ctx.restore();
    sprite(im, x, y, angle, half(im.width), half(im.height), scale, 1, angle < Math.PI);
  });
}

function drawMenuStage() {
  const hut = tinted(img.hut, 0.5, 0.5, 0.5);
  ctx.drawImage(tinted(img.grass, 0.5, 0.5, 0.5), view.x0 - 40, view.y0 - 40, view.w + 80, view.h + 80);
  rfx.drawDecals();
  drawBlood();
  rfx.drawShadows();
  drawWanderers();
  const t = G.now / 1000;
  const tank = Object.assign(Object.create(G.player), { angle: -0.35, turretAngle: -0.35 + Math.sin(t * 0.6) * 0.8, recoil: 0, tread: 0 });
  drawTank(tank, 1);
  for (const h of G.hutches) drawHutch(h, 1, hut, hut);
  for (const [x, y, name] of G.fences) centred(img[name], x, y, 1.5, 1);
  rfx.drawSmoke();
  rfx.drawParticles();
  drawFog(0.2);
  rfx.drawLighting();
  rfx.drawRain();
  // darken behind the title and text so they stay readable
  const g = ctx.createLinearGradient(0, view.y0, 0, view.y1);
  g.addColorStop(0, "rgba(0,0,8,0.5)");
  g.addColorStop(0.5, "rgba(0,0,8,0.2)");
  g.addColorStop(1, "rgba(0,0,8,0.45)");
  ctx.fillStyle = g;
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  rfx.drawGlows();
}

// High scores: the best run in detail, then the top few.
const TAB_NAMES = { local: "MINE", global: "GLOBAL" };

function drawScores() {
  text("HIGH SCORES", W / 2, 20, "#ffd040", { font: `bold 60px ${FONT}`, align: "center", stroke: "rgba(60,30,0,0.9)" });
  for (const b of buttons().filter((x) => x.tab)) drawTab(b, TAB_NAMES[b.tab], b.tab === G.scoresTab);
  if (G.scoresTab === "global") drawBoard();
  else drawLocal();
  for (const b of buttons().filter((x) => x.action === "menu")) drawChoice(b, false, b.label, 26);
}

const date = (d) => (d ? new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "-");

function drawLocal() {
  ctx.save();
  ctx.translate(0, 56); // below the tabs
  drawLocalRuns();
  ctx.restore();
}

function drawLocalRuns() {
  const best = G.runs[0];
  if (!best) {
    roundRect(W / 2 - 330, 250, 660, 150, 18, "rgba(0,0,0,0.6)", "rgba(255,190,90,0.6)");
    text("No runs yet", W / 2, 278, "#ffd040", { font: `bold 44px ${FONT}`, align: "center" });
    text("Finish a game and your best runs appear here.", W / 2, 338, "#dfe8ff", { font: `22px ${FONT}`, align: "center" });
    return;
  }
  roundRect(W / 2 - 430, 130, 860, 210, 18, "rgba(0,0,0,0.65)", "rgba(255,190,90,0.7)");
  text("BEST RUN", W / 2, 142, "#ffc864", { font: `22px ${FONT}`, align: "center" });
  text(String(best.score), W / 2, 168, "#ffffff", { font: `bold 80px ${FONT}`, align: "center", stroke: "rgba(40,20,0,0.8)" });
  const stats = [["LEVEL REACHED", best.level], ["ZOMBIES SQUASHED", best.kills ?? "-"], ["DATE", date(best.date)]];
  stats.forEach(([label, v], i) => {
    const cx = W / 2 - 280 + i * 280;
    text(String(v), cx, 262, "#ffd040", { font: `bold 30px ${FONT}`, align: "center" });
    text(label, cx, 300, "#dfe8ff", { font: `15px ${FONT}`, align: "center", shadow: false });
  });
  roundRect(W / 2 - 430, 360, 860, 250, 18, "rgba(0,0,0,0.55)", "rgba(255,255,255,0.25)");
  const xs = [W / 2 - 380, W / 2 - 280, W / 2 - 150, W / 2 - 50, W / 2 + 90, W / 2 + 300];
  ["RANK", "SCORE", "LEVEL", "KILLS", "KINETIC / POWER / TACTICS", "DATE"].forEach((h, i) => text(h, xs[i], 372, "#9fb0d0", { font: `15px ${FONT}`, align: "center", shadow: false }));
  G.runs.forEach((r, i) => {
    const y = 402 + i * 40, c = i === 0 ? "#ffd040" : "#ffffff";
    [`${i + 1}`, r.score, r.level, r.kills ?? "-", r.up ? r.up.join(" / ") : "-", date(r.date)]
      .forEach((v, k) => text(String(v), xs[k], y, c, { font: `24px ${FONT}`, align: "center" }));
  });
}

// Everyone's best scores from the shared leaderboard: all-time.
function drawBoard() {
  ctx.save();
  ctx.translate(0, 56); // below the tabs
  drawBoardRows();
  ctx.restore();
  const b = buttons().find((x) => x.action === "changename");
  if (b) {
    roundRect(b.x, b.y, b.w, b.h, 12, "rgba(16,16,26,0.85)", "rgba(255,255,255,0.45)");
    text(`NAME: ${playerName() || "not set"}  (change)`, b.x + b.w / 2, b.y + b.h / 2 + 1, "white", { font: `20px ${FONT}`, align: "center", baseline: "middle" });
  }
}

function drawBoardRows() {
  roundRect(W / 2 - 430, 118, 860, 500, 18, "rgba(0,0,0,0.6)", "rgba(255,255,255,0.25)");
  const msg = board.state === "error" ? "Couldn't reach the leaderboard. Try again in a moment."
    : board.state !== "ok" ? "Loading..." : !board.rows.length ? "No scores yet: be the first!" : null;
  if (msg) {
    text(msg, W / 2, 340, "#dfe8ff", { font: `28px ${FONT}`, align: "center" });
  } else {
    const xs = [W / 2 - 380, W / 2 - 330, W / 2 + 90, W / 2 + 220, W / 2 + 340];
    [["RANK", 0, "center"], ["PLAYER", 1, "left"], ["SCORE", 2, "right"], ["LEVEL", 3, "center"], ["KILLS", 4, "center"]]
      .forEach(([h, i, al]) => text(h, xs[i], 126, "#9fb0d0", { font: `15px ${FONT}`, align: al, shadow: false }));
    const me = playerName().toLowerCase();
    // Your own entries get a green band and a YOU tag. If you rank below the 15 shown, your row is added at the bottom.
    const isMine = (r) => me && r.name.toLowerCase() === me;
    const shown = board.rows.slice(0, 15).map((r, i) => ({ r, i }));
    const low = board.rows.findIndex(isMine);
    if (low >= 15) shown[14] = { r: board.rows[low], i: low };
    shown.forEach(({ r, i }, row) => {
      const y = 150 + row * 30, mine = isMine(r);
      if (mine) {
        roundRect(W / 2 - 418, y - 3, 836, 32, 8, "rgba(80,200,90,0.28)", "rgba(140,240,140,0.8)");
        ctx.save();
        ctx.font = `bold 22px ${FONT}`;
        const nx = xs[1] + ctx.measureText(r.name).width + 14; // right after the name
        ctx.restore();
        roundRect(nx, y + 3, 46, 22, 11, "#8cf08c");
        text("YOU", nx + 23, y + 14, "#103a14", { font: `bold 15px ${FONT}`, align: "center", shadow: false, baseline: "middle" });
      }
      const c = mine ? "#b8ffb8" : i === 0 ? "#ffd040" : "#ffffff";
      const f = { font: `${mine ? "bold " : ""}22px ${FONT}`, baseline: "middle" };
      const ty = y + 14;
      text(String(i + 1), xs[0], ty, c, { ...f, align: "center" });
      text(r.name, xs[1], ty, c, { ...f, align: "left" });
      text(String(r.score), xs[2], ty, c, { ...f, align: "right" });
      text(String(r.level), xs[3], ty, c, { ...f, align: "center" });
      text(String(r.kills), xs[4], ty, c, { ...f, align: "center" });
    });
  }
}

function drawOver() {
  drawGrowingCreature(img.turkey);
  centred(img.t_gameover, W / 2, 150, 2);
  const stats = [["ZOMBIES SQUASHED", G.kills], ["LEVEL REACHED", G.currentlevel + 1], ["SCORE", G.player.score]];
  roundRect(W / 2 - 400, 270, 800, 190, 18, "rgba(0,0,0,0.6)", "rgba(255,190,90,0.7)");
  stats.forEach(([label, v], i) => {
    const cx = W / 2 - 260 + i * 260;
    text(String(v), cx, 306, i === 2 ? G.player.css : "#ffd040", { font: `bold 78px ${FONT}`, align: "center", stroke: "rgba(40,20,0,0.8)" });
    text(label, cx, 410, "#dfe8ff", { font: `20px ${FONT}`, align: "center", shadow: false });
  });
  text(G.newBest ? "NEW BEST SCORE!" : `Best: ${G.best.score}  (level ${G.best.level})`, W / 2, 484, G.newBest ? "#ffe060" : "#ffe0a0", { align: "center", font: `bold 34px ${FONT}` });
  ctx.save();
  ctx.globalAlpha = overReady() ? 1 : 0.35; // not usable for a moment after the game ends
  overButtons().forEach((b, i) => drawChoice(b, i === 0, b.label, 26));
  ctx.restore();
}

// ---------------------------------------------------------------- the field
function drawEnemy(e) {
  // Waddle: sway side to side and bob; chicks hop faster and higher. Boss darkens as it takes damage.
  const quick = e.tex === "chick";
  const w = Math.sin(e.age * (quick ? 0.5 : 0.26) + e.phase);
  const bob = 1 + (quick ? 0.1 : e.boss ? 0.02 : 0.045) * w;
  let t = img[e.tex];
  if (e.tint) t = tinted(t, ...e.tint);
  if (e.boss) {
    const r = e.lives / e.maxLives;
    if (r < 0.34) t = tinted(t, 1, 0.5, 0.45);
    else if (r < 0.67) t = tinted(t, 1, 0.75, 0.7);
  }
  const a = e.angle + w * (quick ? 0.06 : 0.1);
  const alpha = clamp01(e.age / 60);
  sprite(t, e.pos.x, e.pos.y, a, half(t.width), half(t.height), e.scale * bob, alpha, e.angle < Math.PI);
  if (e.flash > 0) { // brief white flash when a shell hits without killing
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    sprite(t, e.pos.x, e.pos.y, a, half(t.width), half(t.height), e.scale * bob, alpha * e.flash / 8, e.angle < Math.PI);
    ctx.restore();
  }
}

// Wide health bar across the top while a boss is alive.
function drawBossBar() {
  const b = G.egen.enemies.find((e) => e && e.alive && e.boss);
  if (!b || G.bossAlert > G.now) return; // the title card takes over while it arrives
  const bw = 560, x = W / 2 - bw / 2, y = view.t + 92;
  text("TURKEY BOSS", W / 2, y - 30, "#ff8060", { font: `bold 22px ${FONT}`, align: "center", stroke: "rgba(0,0,0,0.7)" });
  roundRect(x - 4, y - 4, bw + 8, 28, 12, "rgba(0,0,0,0.7)", "rgba(255,255,255,0.5)");
  const f = clamp01(b.lives / b.maxLives);
  roundRect(x, y, Math.max(8, bw * f), 20, 8, f > 0.34 ? "#e03030" : "#ff9030");
}

// Black bars and a title card while the boss arrives.
function drawBossIntro() {
  const left = G.bossAlert - G.now;
  if (left <= 0) return;
  const k = clamp01((3000 - left) / 300) * clamp01(left / 400);
  const bar = 70 * k;
  ctx.fillStyle = "#000";
  ctx.fillRect(view.x0, view.y0, view.w, bar);
  ctx.fillRect(view.x0, view.y1 - bar, view.w, bar);
  text("TURKEY BOSS", W / 2, view.y1 - bar / 2, "#ff6040", { font: `bold 40px ${FONT}`, align: "center", alpha: k, stroke: "rgba(0,0,0,0.8)", baseline: "middle" });
}

// Hutches show how hurt they are: darker, cracked, and burning on the last life.
function drawHutch(h, op, hut, hutHit) {
  const j = h.hit * 0.5;
  const x = h.pos.x + (Math.random() - 0.5) * j, y = h.pos.y + (Math.random() - 0.5) * j;
  const tone = [null, [0.3, 0.25, 0.22], [0.38, 0.34, 0.3], [0.45, 0.42, 0.4]][h.lives];
  const base = h.hit > 0 ? hutHit : tone ? tinted(img.hut, ...tone) : hut;
  centred(base, x, y, h.scale, op, h.angle);
  if (h.lives <= 3) { // cracks
    ctx.save();
    ctx.globalAlpha = op * 0.7;
    ctx.strokeStyle = "#140c08";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 18); ctx.lineTo(x - 16, y - 4); ctx.lineTo(x - 24, y + 10);
    if (h.lives <= 2) { ctx.moveTo(x + 22, y - 26); ctx.lineTo(x + 8, y - 8); ctx.lineTo(x + 18, y + 6); ctx.lineTo(x + 6, y + 22); }
    if (h.lives <= 1) { ctx.moveTo(x - 4, y + 28); ctx.lineTo(x + 2, y + 10); ctx.lineTo(x - 12, y - 6); }
    ctx.stroke();
    ctx.restore();
  }
  if (h.lives === 1) { // flames and a pulsing warning ring
    const f = 0.6 + 0.4 * Math.sin(G.now / 70 + h.pos.x);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = f * op;
    ctx.drawImage(rfx.glowSprite("255,140,40"), x + 6 - 50, y - 26 - 50, 100, 100);
    ctx.globalAlpha = 0.5 * f * op;
    ctx.drawImage(rfx.glowSprite("255,230,120"), x + 6 - 24, y - 30 - 24, 48, 48);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = (0.35 + 0.35 * Math.sin(G.now / 160)) * op;
    ctx.strokeStyle = "#ff3030";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 92, 80, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Kills in quick succession build a combo (display only; scoring is unchanged).
function drawCombo() {
  const left = 1600 - (G.now - G.comboAt);
  if (G.combo < 2 || left <= 0) return;
  const pop = 1 + 0.25 * clamp01((left - 1450) / 150);
  const mult = comboMultiplier(G.combo);
  const y = view.t + 126, a = clamp01(left / 400);
  text(`${G.combo} KILL COMBO!`, W / 2, y, mult > 1 ? "#ff9a40" : "#ffd040", { font: `bold ${Math.round(30 * pop)}px ${FONT}`, align: "center", alpha: a, stroke: "rgba(60,20,0,0.8)" });
  if (mult > 1) text(`SCORE x${mult}`, W / 2, y + 38, "#fff2a0", { font: `bold 22px ${FONT}`, align: "center", alpha: a, stroke: "rgba(60,20,0,0.8)" });
  ctx.fillStyle = `rgba(255,208,64,${0.8 * a})`; // time left to keep the streak going
  ctx.fillRect(W / 2 - 70, y + (mult > 1 ? 70 : 38), 140 * clamp01(left / 1600), 5);
}

// Red glow in the corners a surge is about to come from, with a warning line.
function drawSurgeWarning() {
  if (!G.warn) return;
  const pulse = 0.55 + 0.35 * Math.sin(G.now / 90);
  for (const c of G.warn) {
    const x = c === 1 || c === 2 ? W : 0, y = c >= 2 ? H : 0;
    const g = ctx.createRadialGradient(x, y, 20, x, y, 420);
    g.addColorStop(0, `rgba(255,40,30,${0.6 * pulse})`);
    g.addColorStop(1, "rgba(255,40,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 420, y - 420, 840, 840);
  }
  text("SURGE INCOMING!", W / 2, H * 0.3, "#ff5040", { font: `bold 44px ${FONT}`, align: "center", alpha: pulse + 0.3, stroke: "rgba(40,0,0,0.9)" });
}

// Banner after the last enemy of a level is gone.
function drawLevelClear() {
  const age = G.now - G.clearAt;
  if (age < 0 || age > 2600) return;
  const slide = 1 - Math.pow(1 - clamp01(age / 350), 3);
  const a = clamp01((2600 - age) / 500);
  const y = H * 0.36;
  ctx.fillStyle = `rgba(0,0,0,${0.5 * a})`;
  ctx.fillRect(view.x0, y - 14, view.w, 96 * slide);
  text("LEVEL COMPLETE!", W / 2 - (1 - slide) * 400, y + 34, "#ffd040", { font: `bold 72px ${FONT}`, align: "center", alpha: a, stroke: "rgba(60,30,0,0.9)", baseline: "middle" }); // 34 = half the bar (y-14 .. y+82)
}

// Animated treads: dark cross-links slide along both tracks as the tank drives.
function drawTreads(p, op) {
  const span = 154, step = 14;
  ctx.save();
  ctx.globalAlpha = op * 0.55;
  ctx.translate(p.pos.x, p.pos.y);
  ctx.rotate(p.angle);
  ctx.scale(p.scale, p.scale);
  ctx.strokeStyle = "#1c1c1c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  const off = (p.tread / p.scale) % step;
  for (let y = -span / 2 + off; y < span / 2; y += step) {
    for (const x of [-32, 32]) { ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); }
  }
  ctx.stroke();
  ctx.restore();
}

// The tank: treads, hull, turret (kicks back after firing) and googly eyes.
function drawTank(p, op) {
  const tint = p.colour.map((v) => v / 255);
  centred(tinted(img.base, ...tint), p.pos.x, p.pos.y, p.scale, op, p.angle);
  drawTreads(p, op);
  const tx = p.pos.x - Math.sin(p.turretAngle) * p.recoil, ty = p.pos.y + Math.cos(p.turretAngle) * p.recoil;
  centred(tinted(img.turret, ...tint), tx, ty, p.scale, op, p.turretAngle);
  ctx.save(); // googly eyes ride on the turret; they blink now and then
  ctx.globalAlpha = op;
  ctx.translate(tx, ty);
  ctx.rotate(p.turretAngle);
  drawTankEyes(ctx, p.scale, G.frame % 240 < 7 ? Math.sin((G.frame % 240) / 7 * Math.PI) : 0);
  ctx.restore();

}

function drawField() {
  const op = clamp01(G.opacity);
  const p = G.player;

  ctx.save();
  if (FX.shake) ctx.translate((Math.random() - 0.5) * FX.shake * 2, (Math.random() - 0.5) * FX.shake * 2);

  // ground (extended 40 past the view so screen shake never shows the edge)
  ctx.save();
  ctx.globalAlpha = op;
  ctx.drawImage(tinted(img.grass, ...G.theme.ground), view.x0 - 40, view.y0 - 40, view.w + 80, view.h + 80);
  if (G.displayBorder) {
    ctx.fillStyle = "rgba(255,0,0,0.7)";
    const b = 26;
    ctx.fillRect(view.x0, view.y0, b, view.h);
    ctx.fillRect(view.x1 - b, view.y0, b, view.h);
    ctx.fillRect(view.x0, view.y0, view.w, b);
    ctx.fillRect(view.x0, view.y1 - b, view.w, b);
  }
  ctx.restore();
  drawEdgeDecor(ctx);
  rfx.drawDecals();
  rfx.drawGroundFx();
  drawBlood();
  rfx.drawShadows();

  for (const e of G.egen.enemies) if (e && e.alive) drawEnemy(e);
  const last = rfx.lastEnemy(); // the last chicken left: a pulsing ring under the spotlight
  if (last) {
    const k = 0.5 + 0.5 * Math.sin(G.now / 180);
    ctx.save();
    ctx.strokeStyle = `rgba(255,240,170,${0.5 + 0.4 * k})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(last.pos.x, last.pos.y, 44 + 8 * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // crates bob and glow so they stand out
  const t = G.now / 200;
  for (const c of G.crates) {
    if (!c.visible) continue;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.45 + 0.2 * Math.sin(t + c.id);
    ctx.drawImage(rfx.glowSprite("255,215,90"), c.pos.x - 60, c.pos.y - 60, 120, 120);
    ctx.restore();
    centred(img.crate, c.pos.x, c.pos.y, c.scale * (1 + 0.07 * Math.sin(t + c.id)), op, c.angle + Math.sin(t / 2) * 0.1);
  }

  drawTank(p, op);

  // hutches shake and flash red when hit
  const hut = tinted(img.hut, 0.5, 0.5, 0.5);
  const hutHit = tinted(img.hut, 1, 0.45, 0.45);
  for (const h of G.hutches) if (h.alive) drawHutch(h, op, hut, hutHit);

  // eggs leave a short fading trail
  for (const s of p.projectiles) {
    if (!s.alive) continue;
    for (let k = 3; k >= 1; k--) {
      centred(img[s.tex], s.pos.x - Math.sin(s.angle) * s.speed * k * 1.6, s.pos.y + Math.cos(s.angle) * s.speed * k * 1.6, s.scale * (1 - k * 0.08), 0.35 / k, s.angle);
    }
    centred(img[s.tex], s.pos.x, s.pos.y, s.scale, 1, s.angle);
  }
  for (const [x, y, name] of G.fences) centred(img[name], x, y, 1.5, op);
  centred(tinted(img.sight, 1, 0, 0), p.sight.x, p.sight.y, SCALE * 0.6, op);

  rfx.drawSmoke();
  rfx.drawParticles();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const q of G.particles) sprite(img[q.tex], q.x, q.y, q.spin, 256, 256, q.scaling, q.alpha * q.alpha);
  ctx.restore();
  rfx.drawGlows();
  rfx.drawFloaters();

  for (const h of G.hutches) {
    if (h.alive) text(String(h.lives), h.pos.x, h.pos.y - 30, "#ff3030", { font: `57px ${FONT}`, alpha: G.opacity, stroke: "rgba(60,0,0,0.8)" });
  }
  drawFog(G.theme.fog);
  rfx.drawLighting();
  drawFogPass();
  rfx.drawWeather();
  ctx.restore();
}

function drawHud() {
  const p = G.player;
  const w = p.weapon;
  const x = view.l + 14, y = view.t + 12;
  panel(x, y, 310, 152);
  text(`SCORE ${p.score}`, x + 16, y + 8, "#ffffff", { font: `bold 30px ${FONT}` });
  text(`Points ${p.points}`, x + 16, y + 46, "#ffe08a", { font: `22px ${FONT}` });
  const rows = [["KINETIC", w.level_kinetic, "#ff9a3c"], ["POWER", w.level_power, "#ff5a5a"], ["TACTICS", w.level_tactics, "#5aa8ff"]];
  rows.forEach(([label, lv, col], i) => {
    const yy = y + 84 + i * 22;
    text(label, x + 16, yy, "#dfe8ff", { font: `16px ${FONT}`, shadow: false });
    for (let j = 0; j < 8; j++) roundRect(x + 100 + j * 22, yy + 4, 18, 11, 3, j < lv ? col : "rgba(255,255,255,0.14)");
  });
  if (!isTouchUI()) {
    text("Drive: ARROWS/WASD   Fire: SPACE   Turret: N/M   Upgrade: 1/2/3   Pause: P or ESC   Mute: X", W / 2, view.b - 28, "rgba(255,255,255,0.85)", { align: "center" });
  }
}

// Level number and kill progress (a red notch marks where the boss arrives on boss levels).
// Which level the screen should be talking about. Between levels (and before level 1) the pop-up
// announces the NEXT level, so the header must say the same thing, not the one just finished.
function levelShown() {
  const upcoming = G.rest > 0;
  const idx = Math.max(0, G.currentlevel + (upcoming ? 1 : 0));
  return { number: idx + 1, lvl: G.levels[Math.min(idx, G.levels.length - 1)], upcoming };
}

function drawLevelBar() {
  const { number, lvl, upcoming } = levelShown();
  const bw = 320, x = W / 2 - bw / 2, y = view.t + 46;
  const kills = upcoming ? 0 : Math.min(lvl.kills, lvl.maxenemy);
  text(`LEVEL ${number}${lvl.bossAt >= 0 ? "  -  BOSS LEVEL" : ""}`, W / 2, view.t + 8, lvl.bossAt >= 0 ? "#ff6040" : "#ffd040", { font: `bold 20px ${FONT}`, align: "center", stroke: "rgba(60,30,0,0.9)" });
  roundRect(x - 3, y - 3, bw + 6, 16, 8, "rgba(0,0,0,0.6)");
  roundRect(x, y, Math.max(8, (bw * kills) / lvl.maxenemy), 10, 5, "#6fd16f");
  if (lvl.bossAt >= 0) {
    ctx.fillStyle = "#ff3030";
    ctx.fillRect(x + bw * (lvl.bossAt / lvl.maxenemy) - 2, y - 5, 4, 20);
  }
}

function drawOverlay() {
  const now = G.now;
  if (G.bossAlert > now) {
    const pulse = 0.65 + 0.35 * Math.sin(now / 90);
    text("BOSS INCOMING!", W / 2, 150, "#ff3030", { font: `bold 64px ${FONT}`, align: "center", alpha: pulse * clamp01((G.bossAlert - now) / 500), stroke: "rgba(40,0,0,0.8)" });
  }
  if (G.rest > 0) {
    const a = clamp01((G.rest - now) / 2500);
    // Same gold, bold, outlined style as the HUD level label and the LEVEL COMPLETE banner.
    const { number, lvl: next } = levelShown();
    text(`LEVEL ${number}`, W / 2, H * 0.62, "#ffd040", { font: `bold 96px ${FONT}`, align: "center", alpha: a, stroke: "rgba(60,30,0,0.9)" });
    const nextTheme = themeFor(number - 1, next.bossAt >= 0);
    if (next.bossAt >= 0) text("BOSS LEVEL", W / 2, H * 0.62 + 104, "#ff6040", { font: `bold 44px ${FONT}`, align: "center", alpha: a, stroke: "rgba(40,0,0,0.9)" });
    text(nextTheme.name, W / 2, H * 0.62 + (next.bossAt >= 0 ? 160 : 108), "#dfe8ff", { font: `bold 28px ${FONT}`, align: "center", alpha: a * 0.9, stroke: "rgba(0,0,20,0.8)" });
  }
  // Banners that zoom in and fade out.
  for (const t of G.scrolling) {
    const r = (t.deathtime - now) / t.age;
    if (!t.visible || r <= 0) continue;
    const scale = 1 / (r * 0.01 * (H / 2));
    centred(img[t.tex], W / 2, H / 2, scale, 1 / (2 * scale) - 0.4);
  }
  if (G.currentpickup) centred(img[G.currentpickup], W / 2, H / 2, 0.5, 1.8 * ((G.crateduration - now) / 5000) - 0.4);
}

// The first-game card: what to do and how.
function drawHelp() {
  ctx.fillStyle = "rgba(0,0,12,0.72)";
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  const x = W / 2 - 400, y = 70, w = 800, h = 540;
  roundRect(x, y, w, h, 20, "rgba(18,20,34,0.97)", "#ffd040");
  text("HOW TO PLAY", W / 2, y + 20, "#ffd040", { font: `bold 52px ${FONT}`, align: "center", stroke: "rgba(60,30,0,0.9)" });
  text("Zombie chickens are coming for your hutches. Stop them with your tank!", W / 2, y + 88, "#ffe08a", { font: `22px ${FONT}`, align: "center", shadow: false });
  text("Lose all four hutches and it's game over.", W / 2, y + 120, "#ffe08a", { font: `22px ${FONT}`, align: "center", shadow: false });
  const rows = isTouchUI()
    ? [["DRIVE", "left stick"], ["AIM + FIRE", "right stick"], ["UPGRADES", "tap the buttons on the left"], ["PAUSE", "the pause button, top right"]]
    : [["DRIVE", "WASD or arrow keys"], ["FIRE", "Space"], ["AIM", "Q / E or N / M"], ["UPGRADES", "keys 1, 2, 3"], ["PAUSE", "P or Esc"]];
  rows.forEach(([k, v], i) => {
    const yy = y + 170 + i * 38;
    text(k, x + 190, yy, "#ffd040", { font: `bold 22px ${FONT}`, align: "right", shadow: false });
    text(v, x + 215, yy, "white", { font: `22px ${FONT}`, shadow: false });
  });
  text("Every kill earns points. Spend them on Kinetic, Power or Tactics upgrades at any time.", W / 2, y + 385, "#dfe8ff", { font: `19px ${FONT}`, align: "center", shadow: false });
  text("Drive over crates for extra lives, points, speed and bombs. Every 5th level has a boss!", W / 2, y + 415, "#dfe8ff", { font: `19px ${FONT}`, align: "center", shadow: false });
  for (const b of buttons().filter((r) => r.action === "helpgo")) drawChoice(b, true, b.label, 26);
}

// ---------------------------------------------------------------- on-screen controls
function drawButtons() {
  const p = G.player;
  for (const b of buttons()) {
    if (b.action === "pause") {
      iconButton(b, (cx, cy) => {
        if (G.paused) { // play triangle
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy - 12); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx - 8, cy + 12);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else { // two rounded bars
          roundRect(cx - 12, cy - 12, 8, 24, 3, "white");
          roundRect(cx + 4, cy - 12, 8, 24, 3, "white");
        }
      });
    } else if (b.pm) { // pause menu items
      const main = b.action === "resume";
      roundRect(b.x, b.y, b.w, b.h, 14, main ? "rgba(255,140,30,0.88)" : "rgba(20,24,40,0.85)", "white");
      text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, "white", { font: `${b.label.length === 1 ? 34 : 26}px ${FONT}`, align: "center", baseline: "middle" });
      if (b.key && !isTouchUI()) text(b.key, b.x + b.w - 12, b.y + b.h / 2 + 3, "rgba(255,255,255,0.6)", { font: `14px ${FONT}`, align: "right", shadow: false, baseline: "middle" });
    } else if (b.action.startsWith("upgrade")) {
      const i = Number(b.action.slice(7));
      const lv = p.weapon.levels()[i];
      const ok = p.canUpgrade(i);
      const label = lv >= 8 ? `${UPGRADE_NAMES[i]}  MAX` : `${UPGRADE_NAMES[i]} ${lv + 1}  (${COST[lv]} pts)`;
      ctx.save();
      ctx.globalAlpha = ok ? 1 : 0.45;
      roundRect(b.x, b.y, b.w, b.h, 12, ok ? "rgba(255,140,30,0.85)" : "rgba(0,0,0,0.5)", "white");
      text(label, b.x + b.w / 2 + (isTouchUI() ? 0 : 10), b.y + b.h / 2 + 1, "white", { font: `20px ${FONT}`, align: "center", baseline: "middle" });
      if (ok && !isTouchUI()) drawKeyHint(b, i + 1);
      ctx.restore();
    }
  }
}

function drawKeyHint(b, n) { // the number key that buys this upgrade
  text(String(n), b.x + 20, b.y + b.h / 2 + 1, "#ffe060", { font: `bold 22px ${FONT}`, align: "center", shadow: false, baseline: "middle" });
}

function iconButton(b, draw) {
  roundRect(b.x, b.y, b.w, b.h, 12, "rgba(0,0,0,0.5)", "rgba(255,255,255,0.7)");
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  draw(b.x + b.w / 2, b.y + b.h / 2);
  ctx.restore();
}

function drawTopButtons() {
  iconButton(MUTE_BUTTON, (cx, cy) => {
    cx -= 10;
    ctx.beginPath(); // speaker
    ctx.moveTo(cx - 8, cy - 5); ctx.lineTo(cx - 2, cy - 5); ctx.lineTo(cx + 6, cy - 12);
    ctx.lineTo(cx + 6, cy + 12); ctx.lineTo(cx - 2, cy + 5); ctx.lineTo(cx - 8, cy + 5);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    if (isMuted()) {
      ctx.moveTo(cx + 12, cy - 7); ctx.lineTo(cx + 24, cy + 7);
      ctx.moveTo(cx + 24, cy - 7); ctx.lineTo(cx + 12, cy + 7);
    } else {
      ctx.arc(cx + 6, cy, 9, -0.9, 0.9);
      ctx.moveTo(cx + 6 + 16 * Math.cos(0.9), cy + 16 * Math.sin(0.9));
      ctx.arc(cx + 6, cy, 16, 0.9, -0.9, true);
    }
    ctx.stroke();
  });
  if (!canFullscreen()) return;
  iconButton(FULLSCREEN_BUTTON, (cx, cy) => {
    const d = isFullscreen() ? -1 : 1; // corner brackets point outwards, or inwards when already fullscreen
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = cx + sx * 11 * d, y = cy + sy * 9 * d;
      ctx.moveTo(x - sx * 8 * d, y); ctx.lineTo(x, y); ctx.lineTo(x, y - sy * 7 * d);
    }
    ctx.stroke();
  });
}

function drawStick(s, def) {
  const held = s.id !== null;
  const bx = held ? s.ox : def.x;
  const by = held ? s.oy : def.y;
  ctx.save();
  ctx.globalAlpha = held ? 0.7 : 0.45;
  ctx.beginPath();
  ctx.arc(bx, by, STICK_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.stroke();
  let kx = bx, ky = by;
  if (held) {
    const dx = s.x - s.ox, dy = s.y - s.oy;
    const m = Math.hypot(dx, dy);
    const k = m > STICK_RADIUS ? STICK_RADIUS / m : 1;
    kx += dx * k;
    ky += dy * k;
  }
  ctx.beginPath();
  ctx.arc(kx, ky, 34, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();
  ctx.restore();
  if (!held) text(def.label, bx, by + STICK_RADIUS + 8, "white", { align: "center", font: `22px ${FONT}` });
}

// ---------------------------------------------------------------- frame
export function render(splash) {
  const k = view.scale * view.pixelRatio;
  ctx.setTransform(k, 0, 0, k, -view.x0 * k, -view.y0 * k);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  backdrop();
  if (splash) {
    if (img.t_zombiechickens) centred(img.t_zombiechickens, W / 2, 250, view.w < W ? 1.45 : 1.8);
    text(splash, W / 2, 430, "white", { font: `36px ${FONT}`, align: "center" });
    return;
  }
  if (G.screen === "intro") {
    drawIntro();
  } else if (G.screen === "game") {
    drawField();
    rfx.drawVignette();
    rfx.drawHurt(G.now - G.hurtAt);
    rfx.drawLightning();
    drawHud();
    drawLevelBar();
    drawBossBar();
      drawSurgeWarning();
    drawCombo();
    drawOverlay();
    drawLevelClear();
    drawBossIntro();
    if (isTouchUI() && !G.paused) {
      drawStick(touch.move, { x: view.l + 170, y: view.b - 150, label: "DRIVE" });
      drawStick(touch.aim, { x: view.r - 170, y: view.b - 150, label: "AIM & FIRE" });
    }
    if (G.help) drawHelp();
    if (G.paused) {
      ctx.fillStyle = "rgba(0,0,12,0.55)";
      ctx.fillRect(view.x0, view.y0, view.w, view.h);
      centred(img.t_paused, W / 2, H / 2 - 190, 1.3);
      text(`VOLUME ${isMuted() ? "MUTED" : Math.round(getVolume() * 100) + "%"}`, W / 2, H / 2 + 124 + 14, "#ffffff", { font: `20px ${FONT}`, align: "center" });
    }
    drawButtons();
  } else {
    if (G.screen === "menu" || G.screen === "scores") drawMenuStage();
    else { drawBlood(); drawFog(0.6); rfx.drawGlows(); } // game over keeps the grim backdrop
    G.screen === "menu" ? drawMenu() : G.screen === "scores" ? drawScores() : drawOver();
    rfx.drawVignette();
    rfx.drawLightning();
  }
  drawTopButtons();
  if (G.menuFade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${G.menuFade})`;
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
  }
}
