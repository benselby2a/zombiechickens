// Achievements (pure: no DOM, unit tested). The game reports what happened in `stats`; this file
// says which achievements that unlocks. Unlocks live on the device only (localStorage `zc_ach`).

// stats: { level (highest reached), bossKills, fastBoss (a boss killed in under 20 s), cleanStreak
// (levels in a row with no hutch hit), maxCombo, cardKinds (different card types ever bought),
// lifeKills, dailyDone }
export const ACHIEVEMENTS = [
  { id: "lvl5", name: "GETTING STARTED", desc: "Reach level 5", test: (s) => s.level >= 5 },
  { id: "lvl10", name: "SEASONED", desc: "Reach level 10", test: (s) => s.level >= 10 },
  { id: "lvl15", name: "VETERAN", desc: "Reach level 15", test: (s) => s.level >= 15 },
  { id: "boss", name: "TURKEY TROT", desc: "Defeat a boss", test: (s) => s.bossKills >= 1 },
  { id: "fastboss", name: "QUICK PLUCK", desc: "Defeat a boss within 20 seconds", test: (s) => s.fastBoss },
  { id: "flawless", name: "UNTOUCHABLE", desc: "Clear 3 levels in a row without a hutch being hit", test: (s) => s.cleanStreak >= 3 },
  { id: "combo", name: "COMBO KING", desc: "Reach a 30 kill combo (x4 score)", test: (s) => s.maxCombo >= 30 },
  { id: "cards", name: "ARMOURY", desc: "Buy Kinetic, Power and Tactics upgrades", test: (s) => s.cardKinds >= 3 },
  { id: "kills", name: "EXTERMINATOR", desc: "Squash 500 zombies in total", test: (s) => s.lifeKills >= 500 },
  { id: "daily", name: "DAILY DRIVER", desc: "Finish a daily run", test: (s) => s.dailyDone },
];

export const emptyStats = () => ({ level: 0, bossKills: 0, fastBoss: false, cleanStreak: 0, maxCombo: 0, cardKinds: 0, lifeKills: 0, dailyDone: false });

// Ids that the stats now earn and `unlocked` (an object id -> time) does not have yet.
export const newlyUnlocked = (unlocked, stats) => ACHIEVEMENTS.filter((a) => !unlocked[a.id] && a.test(stats)).map((a) => a.id);

// Keeps only known ids with a numeric time from whatever was stored.
export function cleanUnlocked(raw) {
  const out = {};
  if (raw && typeof raw === "object") for (const a of ACHIEVEMENTS) if (Number.isFinite(raw[a.id])) out[a.id] = raw[a.id];
  return out;
}
