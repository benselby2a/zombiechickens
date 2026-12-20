import test from "node:test";
import assert from "node:assert/strict";
import { ACHIEVEMENTS, emptyStats, newlyUnlocked, cleanUnlocked } from "../../js/goals.js";

test("nothing is unlocked by an empty run, and ids are unique", () => {
  assert.deepEqual(newlyUnlocked({}, emptyStats()), []);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  assert.ok(ACHIEVEMENTS.every((a) => a.name && a.desc));
});

test("each achievement unlocks at its threshold and only once", () => {
  const cases = {
    lvl5: { level: 5 }, lvl10: { level: 10 }, lvl15: { level: 15 }, boss: { bossKills: 1 }, fastboss: { fastBoss: true },
    flawless: { cleanStreak: 3 }, combo: { maxCombo: 30 }, cards: { cardKinds: 7 }, kills: { lifeKills: 500 }, daily: { dailyDone: true },
  };
  for (const a of ACHIEVEMENTS) {
    const below = emptyStats();
    assert.ok(!newlyUnlocked({}, below).includes(a.id), `${a.id} unlocked for nothing`);
    const at = { ...emptyStats(), ...cases[a.id] };
    assert.ok(newlyUnlocked({}, at).includes(a.id), `${a.id} did not unlock`);
    assert.ok(!newlyUnlocked({ [a.id]: 1 }, at).includes(a.id), `${a.id} unlocked twice`);
  }
  assert.deepEqual(Object.keys(cases).sort(), ACHIEVEMENTS.map((a) => a.id).sort());
});

test("stored unlocks are cleaned", () => {
  assert.deepEqual(cleanUnlocked({ lvl5: 123, nope: 5, boss: "x" }), { lvl5: 123 });
  assert.deepEqual(cleanUnlocked(null), {});
});
