// Pacing inside a level (pure: no DOM, unit tested). A level's enemies come as a timeline of
// groups: small CALM trickles from random corners, and SURGES that all pour in from one corner
// (two from level 10) after a warning. The total always equals the level's enemy count.

const SURGE_SHARE = 0.6; // fraction of a level's enemies that arrive in surges
const MIN_FOR_SURGE = 6; // levels with fewer enemies (the first two) are a plain trickle
const SURGE_CAP = 40; // no surge bigger than this (the rest trickles in)

export const surgeCount = (levelIndex) => (levelIndex < 4 ? 1 : levelIndex < 9 ? 2 : 3);

// n split into k near-equal parts (the first parts get the remainder).
const split = (n, k) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));

// Corners are 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
// Returns [{ kind: "calm" | "surge", count, corners: number[] | null }] in the order they happen.
export function planWaves(levelIndex, total) {
  if (total < MIN_FOR_SURGE) return [{ kind: "calm", count: total, corners: null }]; // too few enemies for a surge to mean anything
  const k = surgeCount(levelIndex);
  const surgeTotal = Math.min(Math.round(total * SURGE_SHARE), k * SURGE_CAP);
  const surges = split(surgeTotal, k);
  const calms = split(total - surgeTotal, k + 1);
  const out = [];
  for (let i = 0; i <= k; i++) {
    if (calms[i] > 0) out.push({ kind: "calm", count: calms[i], corners: null });
    if (i < k && surges[i] > 0) {
      const c = (levelIndex * 3 + i * 2) % 4;
      out.push({ kind: "surge", count: surges[i], corners: levelIndex < 9 ? [c] : [c, (c + 1) % 4] });
    }
  }
  return out;
}
