// Visual effects state: particles, smoke, rings, floating text, scorch marks, lights and screen
// shake. Pure data + update (no drawing: render_fx.js draws it). Everything is counted in
// updates (frames at 60 Hz). Orchestrators like killFx() are what game.js calls on game events.
import { rand, randInt } from "./config.js";
import { prune } from "./entities.js";
import { view } from "./view.js";

export const FX = { sparks: [], smoke: [], rings: [], floaters: [], decals: [], lights: [], tracks: [], corpses: [], shake: 0 };
const CAPS = { sparks: 600, smoke: 160, rings: 30, floaters: 40, decals: 80, lights: 24, tracks: 140, corpses: 40 };

export function resetFx() {
  for (const k in CAPS) FX[k].length = 0;
  FX.shake = 0;
}

function add(list, p) {
  const a = FX[list];
  if (a.length >= CAPS[list]) a.shift();
  a.push(p);
}

const pick = (arr) => arr[randInt(arr.length)];

// Heading convention matches the game: 0 = up, clockwise. Sparks kinds:
//   feather, debris: normal blending, spin and fade. spark, ember: additive glow.
export function emit(kind, x, y, n, o = {}) {
  const { colors = ["#fff"], speed = 3, life = 40, size = 5, grav = 0, drag = 0.94, dir = null, spread = Math.PI * 2 } = o;
  for (let i = 0; i < n; i++) {
    const a = dir === null ? rand() * Math.PI * 2 : dir + (rand() - 0.5) * spread;
    const v = speed * (0.35 + rand() * 0.65);
    add("sparks", {
      kind, x, y, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, drag, grav,
      age: 0, life: life * (0.7 + rand() * 0.6), size: size * (0.6 + rand() * 0.8),
      color: pick(colors), rot: rand() * 6.28, vr: (rand() - 0.5) * 0.4,
    });
  }
}

export function puff(x, y, o = {}) {
  const { r = 10, life = 40, a = 0.35, grow = 0.5, color = "90,90,90", vx = (rand() - 0.5) * 0.4, vy = -0.3 - rand() * 0.3 } = o;
  add("smoke", { x, y, vx, vy, r, grow, a, color, age: 0, life });
}

export const ring = (x, y, max, color = "255,200,120", life = 30) => add("rings", { x, y, max, color, age: 0, life });
export const floatText = (x, y, text, color = "#fff2a0", size = 22) => add("floaters", { x, y, text, color, size, age: 0, life: 50 });
export const scorch = (x, y, r) => add("decals", { x, y, r, rot: rand() * 6.28 });
// Tread marks left by the tank and fading corpses of killed enemies (drawn on the ground).
export const track = (x, y, angle) => add("tracks", { x, y, angle, age: 0, life: 260 });
export const corpse = (e) => add("corpses", { x: e.pos.x, y: e.pos.y, angle: e.angle, tex: e.tex, scale: e.scale, boss: !!e.boss, age: 0, life: e.boss ? 420 : 150 });
export const light = (x, y, r, color, life = 12, k = 0.9) => add("lights", { x, y, r, color, life, k, age: 0 });
export const addShake = (m) => { FX.shake = Math.min(24, Math.max(FX.shake, m)); };

export function updateFx() {
  for (const s of FX.sparks) {
    s.age++;
    s.x += s.vx;
    s.y += s.vy;
    s.vx *= s.drag;
    s.vy = s.vy * s.drag + s.grav;
    s.rot += s.vr;
  }
  prune(FX.sparks, (s) => s.age < s.life);
  for (const s of FX.smoke) {
    s.age++;
    s.x += s.vx;
    s.y += s.vy;
    s.r += s.grow;
  }
  prune(FX.smoke, (s) => s.age < s.life);
  for (const k of ["rings", "floaters", "lights", "tracks", "corpses"]) {
    for (const p of FX[k]) p.age++;
    prune(FX[k], (p) => p.age < p.life);
  }
  for (const f of FX.floaters) f.y -= 0.8;
  FX.shake = FX.shake < 0.2 ? 0 : FX.shake * 0.88;
}

// ---------------------------------------------------------------- game-event orchestrators
export const FEATHERS = {
  chick: ["#ffe45a", "#fff3a0", "#ffffff"],
  chicken: ["#ffffff", "#eeeeee", "#d8d8d8", "#c0392b"],
  turkey: ["#8b5a2b", "#a9713a", "#5e3b1c", "#c0392b"],
  turkeyboss: ["#6b2d12", "#8b3a1a", "#c0392b", "#2a1208"],
};
const DEBRIS = ["#c8a06a", "#8b5a2b", "#e8d3a0", "#a0522d"];
const FIRE = ["#fff2b0", "#ffb040", "#ff6a20"];

export function killFx(e, p) {
  const big = e.boss;
  emit("feather", p.x, p.y, big ? 45 : e.tex === "turkey" ? 12 : 8, { colors: FEATHERS[e.tex] || FEATHERS.chick, speed: big ? 5 : 3, life: 55, size: big ? 9 : 6 });
  emit("spark", p.x, p.y, big ? 25 : 4, { colors: ["#ff4030", "#ff8040"], speed: 3, life: 22, size: 2 });
  floatText(p.x, p.y - 20, `+${e.value}`, big ? "#ff7050" : "#fff2a0", big ? 40 : 22);
  if (!big && e.tex !== "chick") addShake(e.tex === "turkey" ? 4 : 2);
  if (big) {
    addShake(20);
    ring(p.x, p.y, 240, "255,120,60", 40);
    ring(p.x, p.y, 150, "255,220,140", 28);
    light(p.x, p.y, 280, "255,150,60", 40);
    scorch(p.x, p.y, 55);
    for (let i = 0; i < 10; i++) puff(p.x + (rand() - 0.5) * 50, p.y + (rand() - 0.5) * 50, { r: 16, life: 80, grow: 0.9, a: 0.5, color: "50,40,40" });
  }
}

export function hitFx(p) {
  emit("spark", p.x, p.y, 6, { colors: ["#ffe9a0", "#ffffff"], speed: 4, life: 14, size: 2 });
  emit("feather", p.x, p.y, 2, { colors: ["#ffffff", "#ffe45a"], speed: 2, life: 40, size: 5 });
  light(p.x, p.y, 70, "255,220,140", 6, 0.6);
}

export function crushFx(e, p) {
  emit("feather", p.x, p.y, 7, { colors: FEATHERS[e.tex] || FEATHERS.chick, speed: 2.5, life: 50, size: 6 });
  addShake(1.5);
}

export function muzzleAt(tx, ty, angle) {
  emit("spark", tx, ty, 5, { colors: FIRE, speed: 5, life: 9, size: 2.5, dir: angle, spread: 0.8 });
  puff(tx, ty, { r: 5, life: 22, a: 0.25, grow: 0.5 });
  light(tx, ty, 130, "255,190,90", 5, 0.9);
}

export const muzzleFx = (pl) => muzzleAt(pl.pos.x + Math.sin(pl.turretAngle) * 38, pl.pos.y - Math.cos(pl.turretAngle) * 38, pl.turretAngle);

export function dustFx(pl) {
  const a = pl.angle;
  puff(pl.pos.x - Math.sin(a) * 30 + (rand() - 0.5) * 14, pl.pos.y + Math.cos(a) * 30 + (rand() - 0.5) * 14, { r: 6, life: 30, a: 0.22, grow: 0.35, color: "150,135,105" });
}

export function hutchHitFx(p) {
  addShake(5);
  emit("debris", p.x, p.y, 7, { colors: DEBRIS, speed: 4, life: 45, size: 4, grav: 0.12 });
  emit("spark", p.x, p.y, 4, { colors: FIRE, speed: 4, life: 14, size: 2 });
}

export function hutchDestroyedFx(h) {
  const { x, y } = h.pos;
  addShake(16);
  ring(x, y, 200, "255,160,70", 35);
  light(x, y, 240, "255,140,50", 35);
  scorch(x, y + 12, 60);
  emit("debris", x, y, 26, { colors: DEBRIS, speed: 6, life: 60, size: 6, grav: 0.15 });
  emit("spark", x, y, 18, { colors: FIRE, speed: 5, life: 26, size: 3 });
  for (let i = 0; i < 8; i++) puff(x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 40, { r: 14, life: 100, grow: 0.8, a: 0.5, color: "55,50,50" });
}

// Level cleared: a burst of coloured confetti from both sides of the field.
export function confettiFx(w, h) {
  const colors = ["#ff5050", "#ffd040", "#60d060", "#50a0ff", "#ff80e0"];
  for (const [x, dir] of [[0, Math.PI / 3], [w, -Math.PI / 3]]) {
    emit("debris", x, h * 0.85, 60, { colors, speed: 11, life: 120, size: 5, grav: 0.18, drag: 0.97, dir, spread: 0.9 });
  }
}

export function hutchSmokeFx(h) {
  puff(h.pos.x + 12 + (rand() - 0.5) * 10, h.pos.y - 34, { r: 7, life: 60, a: 0.3, grow: 0.5, color: "60,60,60" });
}

export function pickupFx(p) {
  ring(p.x, p.y, 120, "255,220,100", 30);
  emit("spark", p.x, p.y, 14, { colors: ["#ffe070", "#ffffff", "#ffb030"], speed: 4, life: 30, size: 2.5 });
  light(p.x, p.y, 150, "255,220,120", 20, 0.8);
}

export function bombFx(p) {
  addShake(18);
  ring(p.x, p.y, 420, "255,200,120", 45);
  ring(p.x, p.y, 260, "255,255,255", 30);
  light(p.x, p.y, 500, "255,190,100", 40);
}

export function explosionLight(p, size, maxAge, kind) {
  const color = kind === "pickup" ? "255,220,120" : "255,170,80";
  light(p.x, p.y, size * 2.5 + 50, color, Math.min(30, Math.max(8, maxAge / 40)), 0.8);
}

// Menu / game over: embers drifting up across the whole visible area.
export function emberFx() {
  if (rand() > 0.35) return;
  const x = view.x0 + rand() * view.w;
  emit("ember", x, view.y1 + 10, 1, { colors: ["#ff9a3c", "#ffcf6a", "#ff6a20"], speed: 1.2, life: 240, size: 2.6, drag: 1, dir: (rand() - 0.5) * 0.6, spread: 0 });
}
