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
    perks: { ...player.perks },
    shield: hutches.map((h) => (h.shield ? 1 : 0)),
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
  // Card perks came later: older saves have none.
  const perk = (v) => (Number.isInteger(v) && v >= 0 && v <= 3 ? v : 0);
  const perks = { speed: perk(s.perks && s.perks.speed), splash: perk(s.perks && s.perks.splash) };
  const shield = Array.isArray(s.shield) && s.shield.length === hutchCount ? s.shield.map((v) => (v ? 1 : 0)) : new Array(hutchCount).fill(0);
  return { level: s.level, score: s.score, points: s.points, up: [...s.up], lives: [...s.lives], perks, shield };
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
  player.perks = { ...s.perks };
  player.maxspeed += 0.4 * s.perks.speed;
  hutches.forEach((h, i) => { h.lives = s.lives[i]; h.alive = h.lives > 0; h.shield = s.shield[i]; });
}

// ---------------------------------------------------------------- high score table
// The best few finished runs, each with its breakdown. Old saves only had a bare best score.
export const MAX_RUNS = 5;

export function validRuns(list, legacyBest) {
  const ok = (r) => r && Number.isFinite(r.score) && r.score > 0 && Number.isFinite(r.level);
  const runs = Array.isArray(list) ? list.filter(ok).map((r) => ({
    score: r.score, level: r.level,
    kills: Number.isFinite(r.kills) ? r.kills : null,
    up: Array.isArray(r.up) && r.up.length === 3 && r.up.every(Number.isFinite) ? r.up : null,
    date: Number.isFinite(r.date) ? r.date : null,
  })) : [];
  if (!runs.length && ok(legacyBest)) runs.push({ score: legacyBest.score, level: legacyBest.level, kills: null, up: null, date: null });
  return runs.sort((a, b) => b.score - a.score).slice(0, MAX_RUNS);
}

// Returns the table with the run added (best first, capped).
export const addRun = (runs, run) => [...runs, run].sort((a, b) => b.score - a.score).slice(0, MAX_RUNS);
