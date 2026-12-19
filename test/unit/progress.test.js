import test from "node:test";
import assert from "node:assert/strict";
import { makeSave, validSave, applySave } from "../../js/progress.js";
import { Player, Hutch, LEVELS } from "../../js/entities.js";

const fresh = () => ({ p: new Player(0, 0, [1, 2, 3]), h: [1, 2, 3, 4].map((i) => new Hutch(i, i)) });

test("a save restores score, points, upgrades and hutch lives", () => {
  const a = fresh();
  a.p.score = 123; a.p.points = 7;
  for (let i = 0; i < 3; i++) a.p.weapon.incKinetic();
  a.p.weapon.incPower(); a.p.weapon.incTactics(); a.p.weapon.incTactics();
  a.h[1].loseLife(2); a.h[3].loseLife(4);
  const save = JSON.parse(JSON.stringify(makeSave(6, a.p, a.h)));
  const v = validSave(save, LEVELS.length);
  assert.ok(v);
  const b = fresh();
  applySave(v, b.p, b.h);
  assert.deepEqual(b.p.weapon.levels(), [4, 2, 3]);
  assert.equal(b.p.weapon.passthrough, a.p.weapon.passthrough);
  assert.equal(b.p.weapon.dmg, a.p.weapon.dmg);
  assert.equal(b.p.score, 123);
  assert.equal(b.p.points, 7);
  assert.deepEqual(b.h.map((h) => [h.lives, h.alive]), [[4, true], [2, true], [4, true], [0, false]]);
});

test("bad or hand-edited saves are rejected", () => {
  const ok = { level: 3, score: 10, points: 2, up: [1, 1, 1], lives: [4, 4, 4, 4] };
  assert.ok(validSave(ok, LEVELS.length));
  for (const bad of [null, "x", {}, { ...ok, level: 0 }, { ...ok, level: 999 }, { ...ok, score: -1 }, { ...ok, up: [1, 1, 99] },
    { ...ok, up: [1, 1] }, { ...ok, lives: [4, 4, 4] }, { ...ok, lives: [0, 0, 0, 0] }, { ...ok, score: NaN }]) {
    assert.equal(validSave(bad, LEVELS.length), null);
  }
});

test("high score table keeps the best few runs, best first, and upgrades old saves", async () => {
  const { addRun, validRuns, MAX_RUNS } = await import("../../js/progress.js");
  let runs = [];
  for (const score of [30, 90, 10, 60, 50, 70, 20]) runs = addRun(runs, { score, level: 2, kills: 5, up: [1, 1, 1], date: 1 });
  assert.equal(runs.length, MAX_RUNS);
  assert.deepEqual(runs.map((r) => r.score), [90, 70, 60, 50, 30]);
  assert.deepEqual(validRuns(undefined, { score: 42, level: 3 }), [{ score: 42, level: 3, kills: null, up: null, date: null }]);
  assert.deepEqual(validRuns([{ score: -1, level: 1 }, "junk", { score: 5, level: 1, up: [1, 2] }], { score: 0, level: 0 }).map((r) => [r.score, r.up]), [[5, null]]);
});
