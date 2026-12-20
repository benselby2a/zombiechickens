import { test } from "node:test";
import assert from "node:assert/strict";
import { Weapon, Player, Level, Hutch, EnemyGen, COST, prune, hitStop, enemyType, zigStep, ENEMY_TYPES, crateSpot, clampToPen } from "../../js/entities.js";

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

test("buying an upgrade needs one point more than its cost (as the original) and charges the cost", () => {
  const p = new Player(0, 0, [0, 0, 0]);
  p.points = COST[1];
  assert.equal(p.canUpgrade(0), false);
  p.points = COST[1] + 1;
  assert.equal(p.canUpgrade(0), true);
  assert.equal(p.upgrade(0), true);
  assert.equal(p.points, 1);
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

import { BOSS_EVERY, bossLives, BOSS_TYPE } from "../../js/entities.js";

test("every 5th level plans one boss at its midpoint", () => {
  assert.equal(new Level(14, 1, true).bossAt, 7);
  assert.equal(new Level(14, 1).bossAt, -1);
  assert.equal(BOSS_EVERY, 5);
});

test("bosses are tougher, slower, worth more and grow stronger each tier", () => {
  const g = new EnemyGen();
  g.setupEnemies(3, 1);
  const boss = g.spawnOne(true, 2);
  assert.equal(boss.boss, true);
  assert.equal(boss.lives, bossLives(2));
  assert.ok(boss.lives > bossLives(0));
  assert.equal(boss.damage, 2);
  assert.equal(boss.value, 10);
  assert.equal(boss.tex, BOSS_TYPE.tex);
  assert.equal(g.spawnOne().boss, false);
});

test("hutch loses several lives at once and dies at zero", () => {
  const h = new Hutch(0, 0);
  h.loseLife(2);
  assert.equal(h.lives, 2);
  assert.equal(h.alive, true);
  h.loseLife(2);
  assert.equal(h.alive, false);
});

test("the tank is kept inside the fence pen at any heading", async () => {
  const { PEN, clampToPen, Player } = await import("../../js/entities.js");
  const p = new Player(640, 360, [1, 2, 3]);
  for (const a of [0, 0.7, 1.57, 2.4, 3.14]) {
    for (const [x, y] of [[-500, -500], [3000, 3000], [-500, 3000], [3000, -500]]) {
      p.angle = a; p.pos = { x, y };
      clampToPen(p);
      assert.ok(p.pos.x > PEN.l && p.pos.x < PEN.r && p.pos.y > PEN.t && p.pos.y < PEN.b);
    }
  }
  p.angle = 0.3; p.pos = { x: 640, y: 360 };
  clampToPen(p);
  assert.deepEqual(p.pos, { x: 640, y: 360 });
});

test("hit-stop grows with enemy size", () => {
  const f = (tex, boss = false) => hitStop({ tex, boss });
  assert.equal(f("chick"), 0);
  assert.ok(f("chicken") < f("turkey") && f("turkey") < f("turkeyboss", true));
});

test("runners and splitters only appear from their levels", () => {
  const kinds = (lvl) => new Set(Array.from({ length: 100 }, (_, v) => enemyType(lvl, v)));
  const tints = (lvl) => [...kinds(lvl)].filter((t) => t.tint).length;
  assert.equal(tints(0), 0);
  assert.equal(tints(1), 0);
  assert.equal(tints(2), 1); // runner
  assert.equal(tints(4), 1);
  assert.equal(tints(5), 2); // runner and splitter
  assert.ok(kinds(0).size === 3 && kinds(5).size === 5);
});

test("a runner's zig-zag stays within a narrow lane", () => {
  const e = { zig: 2.5, phase: 1.3, age: 0 };
  let off = 0, max = 0;
  for (; e.age < 600; e.age++) { off += zigStep(e); max = Math.max(max, Math.abs(off - 0)); }
  assert.ok(max < 60, `drifted ${max}`);
  assert.equal(zigStep({ zig: 0, phase: 0, age: 5 }), 0);
});

test("a dead splitter bursts into three bonus chicks, taking free slots first", () => {
  const g = new EnemyGen();
  g.levelIndex = 6;
  g.setupEnemies(2, 1);
  const parent = g.build(ENEMY_TYPES[4], false, 0, 600, 300, 0);
  parent.pos = { x: 600, y: 300 };
  g.enemies[0] = parent;
  parent.alive = false;
  const kids = g.spawnChicks(parent);
  assert.equal(kids.length, 3);
  assert.ok(kids.every((k) => k.bonus && k.alive && k.tex === "chick"));
  assert.equal(g.enemies[0], kids[0]); // reused the dead slot
  assert.equal(g.enemies.length, 3); // the third chick needed a new slot beyond the level's own
});

test("crates are always placed where the tank can reach them", () => {
  const p = new Player(300, 300, [0, 0, 0]);
  for (const [x, y] of [[-50, -50], [2000, 2000], [0, 700], [1270, 10], [640, 360]]) {
    const c = crateSpot({ x, y });
    for (const ang of [0, Math.PI / 4, Math.PI / 2]) { // some tank pose can sit on it
      p.angle = ang;
      p.pos.x = c.x; p.pos.y = c.y;
      clampToPen(p);
      assert.ok(Math.hypot(p.pos.x - c.x, p.pos.y - c.y) < 45, `${x},${y} at ${ang}`);
    }
  }
  assert.deepEqual(crateSpot({ x: 640, y: 360 }), { x: 640, y: 360 }); // already reachable: untouched
});

test("the same spawn seed gives the same enemies, whatever else happens", async () => {
  const { seedSpawns } = await import("../../js/config.js");
  const run = (noise) => {
    seedSpawns("2026-12-20");
    const g = new EnemyGen();
    g.levelIndex = 8;
    g.setupEnemies(30, 1);
    const out = [];
    for (let i = 0; i < 30; i++) {
      if (noise) Math.random(); // other randomness in the game must not shift the sequence
      const e = g.spawnOne();
      out.push([e.tex, e.pos.x, e.pos.y, e.angle, e.speed].join());
    }
    return out.join("|");
  };
  const a = run(false), b = run(true);
  assert.equal(a, b);
  seedSpawns("2026-12-21");
  const g = new EnemyGen();
  g.setupEnemies(30, 1);
  for (let i = 0; i < 30; i++) g.spawnOne();
  assert.notEqual(a, g.enemies.map((e) => [e.tex, e.pos.x, e.pos.y, e.angle, e.speed].join()).join("|"));
  seedSpawns(null);
});
