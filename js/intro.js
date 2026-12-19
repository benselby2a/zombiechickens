// The opening sequence: a 7.6 s text card ("15 years later...") then the 10 s scene: a James Bond style gun-barrel view. A zombie chicken walks across
// a scope, a tank rolls in and an egg hits the chicken, blood drips down the screen and the title
// is stamped RELOADED. Pure and deterministic: sceneAt(t) gives every position for time t, and
// EVENTS says when sounds/effects fire. render_intro.js draws it, game.js plays the events.
import { W, H, clamp01 } from "./config.js";

export const FPS = 60;
export const SECONDS = 10;
export const PRE = 7.6; // seconds of story text before the scope opens (scene time t is 0 after it)
export const FRAMES = Math.round(FPS * (PRE + SECONDS));
export const CENTER = { x: W / 2, y: H / 2 };
export const R = 300; // scope radius

// Seconds. Chicken passes the crosshair exactly at `hit`.
export const T = {
  open0: 0.6, open1: 1.6, chickenIn: 1.0, tankIn0: 3.0, tankIn1: 5.0, aim0: 4.8, aim1: 5.7,
  fire: 5.8, hit: 6.3, thunder: 6.4, blood0: 6.5, blood1: 7.6, dark0: 7.5, dark1: 8.2,
  title: 7.7, stamp: 8.7, tagline: 9.1, fade: 9.5,
};

export const TARGET = { x: CENTER.x, y: CENTER.y - 20 };
const TANK_END = { x: CENTER.x + 185, y: CENTER.y + 85 };
const TANK_START_X = CENTER.x + 520;
export const TANK_BASE_ANGLE = -Math.PI / 2; // heading left
export const AIM = Math.atan2(TARGET.x - TANK_END.x, -(TARGET.y - TANK_END.y));
export const MUZZLE = { x: TANK_END.x + Math.sin(AIM) * 75, y: TANK_END.y - Math.cos(AIM) * 75 };
export const TITLE = { x: W / 2, y: H / 2 - 30, scale: 1.8 };
const CHICKEN_SPEED = 70; // px per second

export const EVENTS = [
  ["haunt", -PRE], ["tankIn", T.tankIn0], ["fire", T.fire], ["hit", T.hit], ["thunder", T.thunder],
  ["title", T.title], ["stamp", T.stamp],
].map(([name, t]) => ({ name, frame: Math.round((t + PRE) * FPS) }));
export const eventsAt = (frame) => EVENTS.filter((e) => e.frame === frame).map((e) => e.name);

// Where the stamp sits relative to the title, so it overlaps its lower right.
export const stampPos = (cx, cy, scale) => ({ x: cx + 138 * scale, y: cy + 78 * scale });

const ease = (u) => u * u * (3 - 2 * u);
const easeOut = (u) => 1 - (1 - u) ** 3;
const lerp = (a, b, u) => a + (b - a) * u;
const span = (t, a, b) => clamp01((t - a) / (b - a));

// Pseudo-random drip lengths (fixed, so the blood looks the same every time).
export const DRIPS = Array.from({ length: 48 }, (_, i) => {
  const v = Math.sin(i * 12.9898) * 43758.5453;
  return 0.85 + 0.3 * (v - Math.floor(v));
});

export function sceneAt(t) {
  const tankU = ease(span(t, T.tankIn0, T.tankIn1));
  const chickenAlive = t >= T.chickenIn && t < T.hit;
  const eggP = (t - T.fire) / (T.hit - T.fire);
  const sinceFire = Math.max(0, t - T.fire);
  return {
    iris: R * easeOut(span(t, T.open0, T.open1)),
    chicken: {
      visible: chickenAlive,
      x: TARGET.x + (t - T.hit) * CHICKEN_SPEED,
      y: TARGET.y + Math.sin((t - T.hit) * 9) * 4,
      angle: Math.PI / 2 + Math.sin(t * 9) * 0.12, // heading right, waddling
    },
    tank: {
      visible: t >= T.tankIn0 - 0.5,
      x: lerp(TANK_START_X, TANK_END.x, tankU),
      y: TANK_END.y,
      baseAngle: TANK_BASE_ANGLE,
      turretAngle: lerp(TANK_BASE_ANGLE, AIM, ease(span(t, T.aim0, T.aim1))),
      recoil: t >= T.fire ? 9 * Math.exp(-sinceFire * 9) : 0,
    },
    egg: {
      visible: eggP >= 0 && eggP < 1,
      x: lerp(MUZZLE.x, TARGET.x, clamp01(eggP)),
      y: lerp(MUZZLE.y, TARGET.y, clamp01(eggP)),
      angle: t * 20,
    },
    hitDone: t >= T.hit,
    blood: ease(span(t, T.blood0, T.blood1)),
    dark: ease(span(t, T.dark0, T.dark1)),
    titleAlpha: ease(span(t, T.title, T.title + 0.6)),
    titleScale: TITLE.scale + 0.4 * (1 - easeOut(span(t, T.title, T.stamp))),
    stampAge: t - T.stamp, // negative before the slam
    taglineAlpha: ease(span(t, T.tagline, T.tagline + 0.5)),
    fadeOut: span(t, T.fade, SECONDS),
  };
}
