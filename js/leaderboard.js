// Rules for the shared leaderboard (pure: no DOM, unit tested). The game uses them to clean a
// name before sending, and the Cloudflare Worker (worker/) uses the same file to decide whether
// a submitted score is believable, so the two can never disagree.
import { LEVELS } from "./entities.js";

export const NAME_MAX = 12;
const BAD = ["fuck", "shit", "cunt", "nigg", "bitch", "whore", "slut", "twat", "wank"];

// Letters, digits, space and _ . - only; single spaces; at most 12 characters.
export function cleanName(raw) {
  return String(raw ?? "").replace(/[^A-Za-z0-9 _.-]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
}

// Catches simple swearing, including look-alike digits (sh1t) and padding (f.u.c.k).
export function isRude(name) {
  const flat = name.toLowerCase().replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/[5$]/g, "s").replace(/[^a-z]/g, "");
  return BAD.some((w) => flat.includes(w));
}

// The most zombies anyone can have squashed on reaching this level (with slack for splitter chicks).
export function maxKills(level) {
  let n = 0;
  for (let i = 0; i < level; i++) n += LEVELS[Math.min(i, LEVELS.length - 1)][0];
  return Math.ceil(n * 1.6) + 30;
}

export const MAX_LEVEL = 300;
export const maxScore = (kills) => kills * 24 + 600; // boss 10 x combo 4, plus crate bonuses, generously

// The daily run's day: the UTC date, e.g. "2026-12-20" (it changes at midnight UTC for everyone).
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
export const isDayKey = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// Returns the cleaned entry { name, score, level, kills[, day] }, or null if it is not believable.
export function validEntry(e) {
  if (!e || typeof e !== "object") return null;
  const name = cleanName(e.name);
  if (name.length < 1 || isRude(name)) return null;
  const { score, level, kills } = e;
  if (![score, level, kills].every(Number.isInteger)) return null;
  if (level < 1 || level > MAX_LEVEL || kills < 0 || kills > maxKills(level)) return null;
  if (score < 1 || score > maxScore(kills)) return null;
  if (e.day !== undefined && e.day !== null) {
    if (!isDayKey(e.day)) return null;
    return { name, score, level, kills, day: e.day };
  }
  return { name, score, level, kills };
}
