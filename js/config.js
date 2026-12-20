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

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const half = (n) => Math.trunc(n / 2); // C# integer division of a texture size
