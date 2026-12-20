// Shared constants and tiny helpers. No DOM access, safe to import from Node tests.
export const W = 1280;
export const H = 720;
export const SCALE = 0.7;
export const STEP = 1000 / 60; // XNA fixed time step (ms per update)
export const DEG = Math.PI / 180;
export const FONT = '"Comic Sans MS", "Comic Neue", cursive';
export const SMALL_FONT = `19px ${FONT}`; // original 14pt sprite font
export const BIG_FONT = `40px ${FONT}`; // original 30pt sprite font

export const rand = Math.random;
export const randInt = (n) => Math.floor(rand() * n);

// Seeded random numbers for the daily run. Only enemy spawning uses this stream (srand), so
// everyone playing the same seed meets the same enemies in the same order, however they play.
// Everything else (crates, effects, ...) stays on Math.random.
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let spawnStream = Math.random;
export const seedSpawns = (seed) => { spawnStream = seed == null ? Math.random : mulberry32(hashSeed(String(seed))); };
export const srand = () => spawnStream();
export const srandInt = (n) => Math.floor(srand() * n);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const half = (n) => Math.trunc(n / 2); // C# integer division of a texture size
