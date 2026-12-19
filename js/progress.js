// Saved progress between visits (pure: no DOM, unit tested). A save is taken when a new level
// starts and holds what carries over: level, score, points, weapon upgrades and hutch lives.
import { MAX_UPGRADE } from "./entities.js";

export function makeSave(levelIndex, player, hutches) {
  return {
    level: levelIndex,
    score: player.score,
    points: player.points,
    up: player.weapon.levels(),
    lives: hutches.map((h) => Math.max(0, h.lives)),
  };
}

// Returns a cleaned save, or null if it is missing or not usable (storage can be edited by hand).
export function validSave(s, levelCount, hutchCount = 4) {
  const num = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
  if (!s || typeof s !== "object") return null;
  if (!num(s.level, 1, levelCount - 1) || !Number.isInteger(s.level)) return null;
  if (!num(s.score, 0, 1e9) || !num(s.points, 0, 1e9)) return null;
  if (!Array.isArray(s.up) || s.up.length !== 3 || !s.up.every((v) => Number.isInteger(v) && v >= 1 && v <= MAX_UPGRADE)) return null;
  if (!Array.isArray(s.lives) || s.lives.length !== hutchCount || !s.lives.every((v) => Number.isInteger(v) && v >= 0 && v <= 4)) return null;
  if (s.lives.every((v) => v === 0)) return null;
  return { level: s.level, score: s.score, points: s.points, up: [...s.up], lives: [...s.lives] };
}

// Puts a save back onto a fresh player and hutches.
export function applySave(s, player, hutches) {
  const w = player.weapon;
  while (w.level_kinetic < s.up[0]) w.incKinetic();
  while (w.level_power < s.up[1]) w.incPower();
  while (w.level_tactics < s.up[2]) w.incTactics();
  player.restock();
  player.score = s.score;
  player.points = s.points;
  hutches.forEach((h, i) => { h.lives = s.lives[i]; h.alive = h.lives > 0; });
}
