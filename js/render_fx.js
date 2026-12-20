// Drawing for the field's visual effects (state lives in fx.js): shadows, scorch marks, smoke,
// particles, shockwave rings, floating text, the dusk lighting pass, rain and the vignette.
// All coordinates are world units; render.js sets the transform.
import { FONT, W, H, clamp, clamp01 } from "./config.js";
import { img, tinted } from "./assets.js";
import { view } from "./view.js";
import { FX } from "./fx.js";
import { G } from "./game.js";

let ctx;
export const initRenderFx = (canvas) => { ctx = canvas.getContext("2d"); };

// ---------------------------------------------------------------- cached gradient sprites
const cache = new Map();
function radial(key, size, stops) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  cache.set(key, c);
  return c;
}
const shadowSprite = () => radial("shadow", 64, [[0, "rgba(0,0,0,0.55)"], [0.6, "rgba(0,0,0,0.3)"], [1, "rgba(0,0,0,0)"]]);
const scorchSprite = () => radial("scorch", 96, [[0, "rgba(10,6,4,0.7)"], [0.5, "rgba(20,12,8,0.45)"], [1, "rgba(20,12,8,0)"]]);
const smokeSprite = (rgb) => radial(`smoke${rgb}`, 64, [[0, `rgba(${rgb},0.9)`], [0.6, `rgba(${rgb},0.45)`], [1, `rgba(${rgb},0)`]]);
export const glowSprite = (rgb) => radial(`glow${rgb}`, 128, [[0, `rgba(${rgb},1)`], [0.35, `rgba(${rgb},0.4)`], [1, `rgba(${rgb},0)`]]);
const hexToRgb = (h) => `${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)}`;

// ---------------------------------------------------------------- ground level
export function drawDecals() {
  const s = scorchSprite();
  ctx.save();
  for (const d of FX.decals) {
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.drawImage(s, -d.r, -d.r * 0.7, d.r * 2, d.r * 1.4);
    ctx.rotate(-d.rot);
    ctx.translate(-d.x, -d.y);
  }
  ctx.restore();
}

// Tread marks and corpses on the ground; both fade out. Corpses are the enemy sprite, flattened and darkened.
export function drawGroundFx() {
  ctx.save();
  ctx.fillStyle = "#000";
  for (const t of FX.tracks) {
    ctx.globalAlpha = 0.22 * (1 - t.age / t.life);
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.fillRect(-3, -7, 6, 14);
    ctx.rotate(-t.angle);
    ctx.translate(-t.x, -t.y);
  }
  for (const c of FX.corpses) {
    const im = tinted(img[c.tex], 0.35, 0.3, 0.3);
    const k = clamp01(c.age / 8); // drops flat over the first few frames
    ctx.save();
    ctx.globalAlpha = 0.85 * clamp01((c.life - c.age) / 50);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle + 1.2);
    ctx.scale(c.scale * (1 + 0.15 * k), c.scale * (1 - 0.45 * k));
    ctx.drawImage(im, -im.width / 2, -im.height / 2);
    ctx.restore();
  }
  ctx.restore();
}

export function shadow(x, y, rx, ry, angle = 0, alpha = 1) {
  ctx.globalAlpha = alpha;
  if (angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(shadowSprite(), -rx, -ry, rx * 2, ry * 2);
    ctx.restore();
  } else {
    ctx.drawImage(shadowSprite(), x - rx, y - ry, rx * 2, ry * 2);
  }
}

export function drawShadows() {
  ctx.save();
  for (const e of G.egen.enemies) {
    if (!e || !e.alive) continue;
    const t = img[e.tex];
    const s = Math.max(t.width, t.height) * e.scale * 0.5;
    shadow(e.pos.x + 5, e.pos.y + 10, s * 0.8, s * 0.45, 0, 0.9);
  }
  const p = G.player;
  shadow(p.pos.x + 7, p.pos.y + 9, 36, 52, p.angle, 0.9);
  for (const c of G.crates) if (c.visible) shadow(c.pos.x + 4, c.pos.y + 8, 30, 18, 0, 0.8);
  ctx.restore();
}

// ---------------------------------------------------------------- above the ground
export function drawSmoke() {
  for (const s of FX.smoke) {
    const t = s.age / s.life;
    ctx.globalAlpha = s.a * (1 - t) * Math.min(1, s.age / 6);
    ctx.drawImage(smokeSprite(s.color), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
  }
  ctx.globalAlpha = 1;
}

export function drawParticles() {
  for (const s of FX.sparks) {
    if (s.kind !== "feather" && s.kind !== "debris") continue;
    const t = s.age / s.life;
    ctx.globalAlpha = 1 - t * t;
    ctx.fillStyle = s.color;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    if (s.kind === "feather") {
      ctx.beginPath();
      ctx.ellipse(0, 0, s.size, s.size * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-s.size / 2, -s.size / 3, s.size, s.size * 0.66);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Additive layer: glowing sparks, embers, shockwaves and light glows.
export function drawGlows() {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const s of FX.sparks) {
    if (s.kind !== "spark" && s.kind !== "ember") continue;
    const t = s.age / s.life;
    const a = 1 - t * t;
    if (s.kind === "ember") {
      ctx.globalAlpha = a * (0.6 + 0.4 * Math.sin(s.age * 0.3));
      const r = s.size * 5;
      ctx.drawImage(glowSprite(hexToRgb(s.color)), s.x - r, s.y - r, r * 2, r * 2);
    } else {
      ctx.globalAlpha = a;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 1.8, s.y - s.vy * 1.8);
      ctx.stroke();
    }
  }
  for (const r of FX.rings) {
    const t = r.age / r.life;
    const radius = r.max * (1 - (1 - t) * (1 - t));
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.strokeStyle = `rgb(${r.color})`;
    ctx.lineWidth = 1 + 6 * (1 - t);
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFloaters() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const f of FX.floaters) {
    const t = f.age / f.life;
    ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    ctx.font = `bold ${Math.round(f.size * (1 + 0.5 * Math.max(0, 0.2 - t) * 5))}px ${FONT}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- lighting (dusk + lights)
const LM_SCALE = 0.25; // the light map is rendered small; upscaling makes it soft for free
const LM_MARGIN = 40; // covers the screen-shake overshoot
let lm = null;

// The one enemy left in the level (nothing more to spawn), or null.
export function lastEnemy() {
  const lvl = G.levels[G.currentlevel];
  if (G.screen !== "game" || !lvl || lvl.maxenemy - lvl.kills > 1) return null;
  const alive = G.egen.enemies.filter((e) => e && e.alive);
  return alive.length === 1 ? alive[0] : null;
}

function sceneLights() {
  const out = [];
  const p = G.player;
  out.push({ x: p.pos.x + Math.sin(p.angle) * 95, y: p.pos.y - Math.cos(p.angle) * 95, r: 190, k: 0.85, color: "255,236,190" }); // headlights
  out.push({ x: p.pos.x, y: p.pos.y, r: 85, k: 0.6 });
  for (const h of G.hutches) if (h.alive) out.push({ x: h.pos.x - 4, y: h.pos.y + 8, r: 100 + (h.hit > 0 ? 40 : 0), k: 0.8, color: "255,190,110" });
  for (const c of G.crates) if (c.visible) out.push({ x: c.pos.x, y: c.pos.y, r: 90, k: 0.75, color: "255,225,120" });
  for (const e of G.egen.enemies) if (e && e.alive && e.boss) out.push({ x: e.pos.x, y: e.pos.y, r: 130, k: 0.5, color: "255,60,40" });
  const last = lastEnemy();
  if (last) out.push({ x: last.pos.x, y: last.pos.y, r: 200 + 25 * Math.sin(G.now / 180), k: 1, color: "255,250,215" }); // spotlight on the last chicken
  for (const l of FX.lights) out.push({ x: l.x, y: l.y, r: l.r, k: l.k * (1 - l.age / l.life), color: l.color });
  return out;
}

const BRIGHTEN = 0.6; // < 1 lifts the dusk: the darkness overlay is this fraction of its old strength
export function drawLighting() {
  const th = G.theme;
  const ambient = clamp(0.2 + 0.012 * (G.currentlevel + 1) + th.dark, 0.14, 0.5) * BRIGHTEN * (1 - G.flashAmt);
  const x0 = view.x0 - LM_MARGIN, y0 = view.y0 - LM_MARGIN;
  const w = view.w + LM_MARGIN * 2, h = view.h + LM_MARGIN * 2;
  const lw = Math.ceil(w * LM_SCALE), lh = Math.ceil(h * LM_SCALE);
  if (!lm || lm.width !== lw || lm.height !== lh) {
    lm = document.createElement("canvas");
    lm.width = lw;
    lm.height = lh;
  }
  const c = lm.getContext("2d");
  const lights = sceneLights();
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, lw, lh);
  c.fillStyle = `rgba(${th.ambient.join(",")},${ambient})`;
  c.fillRect(0, 0, lw, lh);
  c.globalCompositeOperation = "destination-out";
  for (const l of lights) {
    const x = (l.x - x0) * LM_SCALE, y = (l.y - y0) * LM_SCALE, r = l.r * LM_SCALE;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${clamp01(l.k)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.drawImage(lm, x0, y0, w, h);
  // warm colour on top of the lit areas
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const l of lights) {
    if (!l.color) continue;
    ctx.globalAlpha = clamp01(l.k) * 0.28;
    ctx.drawImage(glowSprite(l.color), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screen space
const drops = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), v: 12 + Math.random() * 10, len: 10 + Math.random() * 14 }));
const wrap = (v, m) => ((v % m) + m) % m;

// Weather for the current theme: rain, a heavier storm, drifting leaves, rising embers (mist is just fog).
export function drawWeather() {
  const w = G.theme.weather;
  if (w === "rain") drawRain(1);
  else if (w === "storm") { drawRain(1); drawRain(1, 0.37); }
  else if (w === "leaves") drawLeaves();
  else if (w === "embers") drawEmbers();
}

const LEAF = ["#9a5a2a", "#7a4020", "#a0782c", "#5e2e14"]; // muted so they never read as shells
function drawLeaves() {
  const t = G.now / 16.67;
  const w = view.w + 80, h = view.h + 60;
  ctx.save();
  drops.forEach((d, i) => {
    if (i > 16) return;
    const x = view.x0 - 40 + wrap(d.x * w + Math.sin(t * 0.02 + i) * 30 + t * 0.25, w);
    const y = view.y0 - 30 + wrap(d.y * h + t * (0.5 + d.v * 0.03), h);
    ctx.fillStyle = LEAF[i % LEAF.length];
    ctx.globalAlpha = 0.3;
    ctx.translate(x, y);
    ctx.rotate(t * 0.03 + i);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-(t * 0.03 + i));
    ctx.translate(-x, -y);
  });
  ctx.restore();
}

function drawEmbers() {
  const t = G.now / 16.67;
  const w = view.w + 80, h = view.h + 60;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  drops.forEach((d, i) => {
    if (i > 22) return;
    const x = view.x0 - 40 + wrap(d.x * w + Math.sin(t * 0.03 + i) * 20, w);
    const y = view.y0 - 30 + wrap(d.y * h - t * (0.3 + d.v * 0.02), h);
    ctx.globalAlpha = 0.12 + 0.12 * Math.sin(t * 0.06 + i);
    ctx.drawImage(glowSprite("200,80,40"), x - 4, y - 4, 8, 8);
  });
  ctx.restore();
}

export function drawRain(density = 1, phase = 0) {
  const t = G.now / 16.67 + phase * 100;
  const w = view.w + 80, h = view.h + 60;
  ctx.save();
  ctx.strokeStyle = "rgba(200,220,255,0.3)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const d of drops) {
    const x = view.x0 - 40 + wrap(d.x * w - t * d.v * 0.25, w);
    const y = view.y0 - 30 + wrap(d.y * h + t * d.v, h);
    ctx.moveTo(x, y);
    ctx.lineTo(x - d.len * 0.25, y + d.len);
  }
  ctx.stroke();
  ctx.restore();
}

let vg = null;
let vgKey = "";
export function drawVignette() {
  const key = `${Math.round(view.w)}x${Math.round(view.h)}`;
  if (key !== vgKey) {
    vgKey = key;
    vg = document.createElement("canvas");
    vg.width = 256;
    vg.height = Math.max(64, Math.round((256 * view.h) / view.w));
    const c = vg.getContext("2d");
    const g = c.createRadialGradient(vg.width / 2, vg.height / 2, Math.min(vg.width, vg.height) * 0.3, vg.width / 2, vg.height / 2, Math.hypot(vg.width, vg.height) / 2);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.6)");
    c.fillStyle = g;
    c.fillRect(0, 0, vg.width, vg.height);
  }
  ctx.drawImage(vg, view.x0, view.y0, view.w, view.h);
}

export function drawLightning() {
  if (G.flashAmt <= 0) return;
  ctx.fillStyle = `rgba(204,204,255,${0.55 * G.flashAmt})`;
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
}

// Red pulse around the screen edge for about half a second after a hutch is hit.
export function drawHurt(age) {
  const a = 1 - age / 600;
  if (a <= 0) return;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(view.w, view.h) * 0.3, W / 2, H / 2, Math.hypot(view.w, view.h) / 2);
  g.addColorStop(0, "rgba(220,20,20,0)");
  g.addColorStop(1, `rgba(220,20,20,${0.5 * a})`);
  ctx.fillStyle = g;
  ctx.fillRect(view.x0, view.y0, view.w, view.h);
}
