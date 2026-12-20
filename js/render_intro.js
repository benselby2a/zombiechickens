// Drawing for the opening sequence (timeline in intro.js) and the title with its RELOADED stamp,
// which the menu reuses. World coordinates; render.js sets the transform.
import { W, H, FONT, clamp01 } from "./config.js";
import { img, tinted } from "./assets.js";
import { view } from "./view.js";
import { FX } from "./fx.js";
import { G } from "./game.js";
import { isTouchUI } from "./touch.js";
import * as rfx from "./render_fx.js";
import { drawTankEyes } from "./tank_art.js";
import { sceneAt, CENTER as C, TITLE, T, R, DRIPS, FPS, PRE, stampPos } from "./intro.js";

let ctx;
export const initRenderIntro = (canvas) => { ctx = canvas.getContext("2d"); };

function blit(image, x, y, scale, alpha = 1, angle = 0, flip = false) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  ctx.restore();
}

function label(str, x, y, font, color, alpha = 1, align = "center") {
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 6;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- the RELOADED stamp
let stampCanvas = null;
function stampSprite() {
  if (stampCanvas) return stampCanvas;
  const w = 600, h = 200;
  stampCanvas = document.createElement("canvas");
  stampCanvas.width = w;
  stampCanvas.height = h;
  const x = stampCanvas.getContext("2d");
  const ink = "#d8341c";
  x.strokeStyle = x.fillStyle = ink;
  x.lineWidth = 11;
  x.beginPath(); x.roundRect(12, 12, w - 24, h - 24, 18); x.stroke();
  x.lineWidth = 3;
  x.beginPath(); x.roundRect(30, 30, w - 60, h - 60, 10); x.stroke();
  x.font = '900 100px Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif';
  x.textAlign = "center";
  x.textBaseline = "middle";
  if ("letterSpacing" in x) x.letterSpacing = "6px";
  x.fillText("RELOADED", w / 2 + 3, h / 2 + 6);
  // worn ink: knock out speckles, blotches and scratches (fixed seed, so it always looks the same)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 420; i++) {
    x.globalAlpha = 0.5 + rnd() * 0.5;
    x.beginPath(); x.arc(rnd() * w, rnd() * h, 0.6 + rnd() * rnd() * 4.5, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 0.9;
  for (let i = 0; i < 16; i++) {
    x.lineWidth = 1 + rnd() * 2;
    x.beginPath(); x.moveTo(rnd() * w, rnd() * h); x.lineTo(rnd() * w, rnd() * h); x.stroke();
  }
  return stampCanvas;
}

// Title image with the stamp across its lower right. stampAge < 0: no stamp yet. Used for the
// intro (stamp animates in) and the menu (pass a large age: already stamped).
export function drawTitle(cx, cy, scale, alpha = 1, stampAge = Infinity, subtle = false) {
  blit(img.t_zombiechickens, cx, cy, scale, alpha);
  if (stampAge < 0) return;
  const slam = clamp01(stampAge / 0.12); // 0 -> 1 while it drops on
  const squash = stampAge > 0.12 ? 1 - 0.05 * Math.sin(clamp01((stampAge - 0.12) / 0.2) * Math.PI) : 1;
  const k = (1 + (1 - slam) * (1 - slam) * 2.4) * squash;
  const p = subtle ? { x: cx + 150 * scale, y: cy + 30 * scale } : stampPos(cx, cy, scale);
  const size = subtle ? 0.6 : 1; // the menu keeps a smaller, fainter stamp
  ctx.save();
  ctx.globalAlpha = clamp01(stampAge / 0.05) * (subtle ? 0.45 : 0.94) * clamp01(alpha * 2);
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.13 + (1 - slam) * 0.5);
  ctx.scale(0.5 * scale * k * size, 0.5 * scale * k * size);
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = subtle ? 6 : 14;
  ctx.drawImage(stampSprite(), -300, -100);
  ctx.restore();
}

// ---------------------------------------------------------------- the scope
function drawScene(s, t) {
  // ground and soft light
  ctx.drawImage(tinted(img.grass, 0.55, 0.62, 0.55), C.x - 460, C.y - 340, 920, 680);
  const g = ctx.createRadialGradient(C.x, C.y, 40, C.x, C.y, R);
  g.addColorStop(0, "rgba(255,240,200,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(C.x - R, C.y - R, R * 2, R * 2);

  if (s.hitDone) { // egg splat and blood where the chicken was
    blit(img.blood, C.x, C.y - 10, 3.4, 0.9, 0.6);
    ctx.save(); // egg yolk splat
    ctx.fillStyle = "rgba(255,215,70,0.92)";
    ctx.beginPath(); ctx.ellipse(C.x + 6, C.y - 14, 34, 26, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,250,235,0.85)";
    ctx.beginPath(); ctx.ellipse(C.x - 4, C.y - 6, 52, 38, -0.3, 0, Math.PI * 2); ctx.globalCompositeOperation = "destination-over"; ctx.fill();
    ctx.restore();
  }
  const ch = s.chicken;
  if (ch.visible) {
    ctx.save();
    rfx.shadow(ch.x + 10, ch.y + 26, 64, 36, 0, 1);
    ctx.restore();
    blit(img.chicken, ch.x, ch.y, 1.45 * (1 + 0.035 * Math.sin(t * 18)), 1, ch.angle, ch.angle < Math.PI);
  }
  const tk = s.tank;
  if (tk.visible) {
    ctx.save();
    rfx.shadow(tk.x + 12, tk.y + 14, 64, 100, tk.baseAngle, 1);
    ctx.restore();
    const tint = [70 / 255, 130 / 255, 180 / 255];
    blit(tinted(img.base, ...tint), tk.x, tk.y, 1.1, 1, tk.baseAngle);
    blit(tinted(img.turret, ...tint), tk.x - Math.sin(tk.turretAngle) * tk.recoil, tk.y + Math.cos(tk.turretAngle) * tk.recoil, 1.1, 1, tk.turretAngle);
    ctx.save();
    ctx.translate(tk.x - Math.sin(tk.turretAngle) * tk.recoil, tk.y + Math.cos(tk.turretAngle) * tk.recoil);
    ctx.rotate(tk.turretAngle);
    drawTankEyes(ctx, 1.1);
    ctx.restore();
  }
  const e = s.egg;
  if (e.visible) {
    for (let k = 4; k >= 1; k--) blit(img.egg, e.x - (e.x - C.x) * 0.02 * k, e.y + k * 3, 0.9, 0.3 / k, e.angle);
    blit(img.egg, e.x, e.y, 0.9, 1, e.angle);
  }
}

function drawScope(s, t) {
  const r = s.iris;
  ctx.save();
  ctx.translate(Math.sin(t * 0.9) * 3, Math.cos(t * 1.3) * 2.5); // the scope sways
  ctx.save();
  ctx.beginPath();
  ctx.arc(C.x, C.y, r, 0, Math.PI * 2);
  ctx.clip();
  drawScene(s, t);
  rfx.drawSmoke();
  rfx.drawParticles();
  rfx.drawGlows();
  rfx.drawFloaters();
  ctx.restore();
  ctx.restore();

  // inner vignette, film grain, flash
  ctx.save();
  ctx.beginPath();
  ctx.arc(C.x, C.y, r, 0, Math.PI * 2);
  ctx.clip();
  const v = ctx.createRadialGradient(C.x, C.y, r * 0.5, C.x, C.y, r);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.8)");
  ctx.fillStyle = v;
  ctx.fillRect(C.x - r, C.y - r, r * 2, r * 2);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 40; i++) ctx.fillRect(C.x - r + Math.random() * r * 2, C.y - r + Math.random() * r * 2, 2, 2);
  if (G.introFlash > 0) {
    ctx.fillStyle = `rgba(255,250,235,${0.85 * G.introFlash})`;
    ctx.fillRect(C.x - r, C.y - r, r * 2, r * 2);
  }
  ctx.restore();

  // reticle
  ctx.save();
  ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.fillStyle = "rgba(0,0,0,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(C.x - r, C.y); ctx.lineTo(C.x - 14, C.y); ctx.moveTo(C.x + 14, C.y); ctx.lineTo(C.x + r, C.y);
  ctx.moveTo(C.x, C.y - r); ctx.lineTo(C.x, C.y - 14); ctx.moveTo(C.x, C.y + 14); ctx.lineTo(C.x, C.y + r);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(C.x, C.y, r * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  for (let d = 50; d < r - 20; d += 50) {
    for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      ctx.beginPath(); ctx.arc(C.x + dx, C.y + dy, 3, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(220,30,30,0.9)";
  ctx.beginPath(); ctx.arc(C.x, C.y, 3, 0, 7); ctx.fill();
  ctx.restore();

  // rifling grooves and the bright rim
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const a0 = (i / 14) * Math.PI * 2 + t * 0.25;
    ctx.beginPath();
    for (let u = 0; u <= 1.001; u += 0.1) {
      const rr = r * (0.7 + 0.3 * u), a = a0 + u * 0.9;
      ctx.lineTo(C.x + Math.cos(a) * rr, C.y + Math.sin(a) * rr);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.beginPath(); ctx.arc(C.x, C.y, r - 6, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath(); ctx.arc(C.x, C.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawBloodDrip(p) {
  const cols = DRIPS.length;
  const w = view.w / cols + 2;
  const g = ctx.createLinearGradient(0, view.y0, 0, view.y1);
  g.addColorStop(0, "#5a0606");
  g.addColorStop(1, "#c41414");
  ctx.fillStyle = g;
  for (let i = 0; i < cols; i++) {
    const len = p * (view.h * 1.25 + 120) * DRIPS[i];
    ctx.beginPath();
    ctx.roundRect(view.x0 + i * (view.w / cols) - 1, view.y0 - 10, w, len + 10, [0, 0, w / 2, w / 2]);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,150,150,0.25)"; // wet highlight along the drips
  for (let i = 0; i < cols; i++) {
    const len = p * (view.h * 1.25 + 120) * DRIPS[i];
    ctx.fillRect(view.x0 + i * (view.w / cols) + w * 0.25, view.y0, 3, len - w * 0.3);
  }
}

// ---------------------------------------------------------------- the whole sequence
// The story card before the scope opens: one line at a time fades in, holds, and fades out.
const STORY = [
  { text: "FIFTEEN YEARS AGO...", color: "#e8e0d0", size: 64, in: 0.4, out: 2.6 },
  { text: "WE THOUGHT THE ZOMBIE CHICKENS", sub: "WERE GONE FOR GOOD.", color: "#e8e0d0", size: 46, in: 3.0, out: 5.2 },
  { text: "WE WERE WRONG.", color: "#ff3a2a", size: 96, in: 5.6, out: 7.3 },
];
function drawStory(tp) {
  for (const l of STORY) {
    const fadeIn = clamp01((tp - l.in) / 1.0);
    const a = fadeIn * clamp01((l.out - tp) / 0.5);
    if (a <= 0) continue;
    const y = H / 2 - l.size / 2 - (l.sub ? 30 : 0) + (1 - fadeIn) * 12;
    label(l.text, W / 2, y, `bold ${l.size}px ${FONT}`, l.color, a);
    if (l.sub) label(l.sub, W / 2, y + l.size + 14, `bold ${l.size}px ${FONT}`, l.color, a);
  }
}

export function drawIntro() {
  const t = G.introFrame / FPS - PRE;
  const s = sceneAt(t);
  ctx.fillStyle = "#000";
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
  if (t < 0) drawStory(t + PRE);

  ctx.save();
  if (FX.shake) ctx.translate((Math.random() - 0.5) * FX.shake * 2, (Math.random() - 0.5) * FX.shake * 2);
  if (s.iris > 1 && t < T.dark1) drawScope(s, t);
  if (s.blood > 0) drawBloodDrip(s.blood);
  if (s.dark > 0) {
    ctx.save();
    ctx.globalAlpha = s.dark;
    const g = ctx.createRadialGradient(TITLE.x, TITLE.y, 60, TITLE.x, TITLE.y, Math.hypot(view.w, view.h) / 2);
    g.addColorStop(0, "#4a0707");
    g.addColorStop(1, "#050000");
    ctx.fillStyle = g;
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
    ctx.restore();
  }
  if (t >= T.title) {
    rfx.drawGlows(); // embers
    drawTitle(TITLE.x, TITLE.y, s.titleScale, s.titleAlpha, s.stampAge);
    label("BACK FROM THE DEAD", TITLE.x, TITLE.y + 215, `32px ${FONT}`, "#ffb090", s.taglineAlpha);
  }
  ctx.restore();

  if (t >= T.stamp && G.introFlash > 0) { // the stamp's impact flash
    ctx.fillStyle = `rgba(255,230,200,${0.4 * G.introFlash})`;
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
  }
  if (s.fadeOut > 0) {
    ctx.fillStyle = `rgba(0,0,0,${s.fadeOut})`;
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
  }
  if (G.introFrame > 60 && s.fadeOut < 0.3) {
    label(isTouchUI() ? "Tap anywhere to skip" : "Click or press ENTER to skip", W / 2, view.b - 30, `18px ${FONT}`, "#ffffff", 0.45);
  }
}
