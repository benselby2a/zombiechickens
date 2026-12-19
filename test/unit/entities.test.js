import { test } from "node:test";
import assert from "node:assert/strict";
import { Weapon, Player, Level, EnemyGen, COST, prune } from "../../js/entities.js";

test("upgrades follow the original tables and stop at level 8", () => {
  const w = new Weapon();
  while (w.incKinetic());
  while (w.incPower());
  while (w.incTactics());
  assert.deepEqual(w.levels(), [8, 8, 8]);
  assert.equal(w.speed, 12);
  assert.equal(w.passthrough, 5);
  assert.equal(w.maxrounds, 12);
  assert.equal(w.spread, 7);
  assert.equal(w.dmg, 5);
});

test("buying an upgrade needs its cost in points and charges it", () => {
  const p = new Player(0, 0, [0, 0, 0]);
  p.points = COST[1] - 1;
  assert.equal(p.canUpgrade(0), false);
  p.points = COST[1];
  assert.equal(p.canUpgrade(0), true);
  assert.equal(p.upgrade(0), true);
  assert.equal(p.points, 0);
  assert.equal(p.weapon.level_kinetic, 2);
});

test("fire respects the rate limit, round count and spread", () => {
  const p = new Player(100, 100, [0, 0, 0]);
  assert.equal(p.fire(1), false); // 1 % 3 != 0
  assert.equal(p.fire(3), true);
  assert.equal(p.fire(3), false); // maxrounds 1 already in flight
  p.weapon.incTactics(); // spread 3
  p.restock();
  let n = 0;
  while (p.fire(3)) n++;
  assert.equal(n, 3);
  const angles = p.projectiles.filter((s) => s.alive).map((s) => s.angle - p.turretAngle);
  assert.ok(angles.some((a) => a < 0) && angles.some((a) => a > 0) && angles.some((a) => a === 0));
});

test("levels and spawning", () => {
  const l = new Level(2, 1);
  l.killEnemy();
  assert.equal(l.done, false);
  l.killEnemy();
  assert.equal(l.done, true);
  const g = new EnemyGen();
  g.setupEnemies(5, 1);
  for (let i = 0; i < 7; i++) g.spawnOne();
  assert.equal(g.enemies.filter(Boolean).length, 5);
  assert.equal(g.hitEnemy(0, 99) !== null, true);
});

test("prune keeps order and drops in place", () => {
  const a = [1, 2, 3, 4, 5];
  prune(a, (x) => x % 2);
  assert.deepEqual(a, [1, 3, 5]);
});
