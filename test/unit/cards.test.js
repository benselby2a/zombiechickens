import test from "node:test";
import assert from "node:assert/strict";
import { cardInfo, drawCards, applyCard, CARD_IDS, STACK_MAX } from "../../js/cards.js";
import { Player, Hutch, MAX_UPGRADE } from "../../js/entities.js";
import { makeSave, validSave, applySave } from "../../js/progress.js";

const fresh = () => ({ p: new Player(0, 0, [1, 2, 3]), h: [1, 2, 3, 4].map((i) => new Hutch(i, i)) });
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test("a draw gives three different, takeable cards", () => {
  const { p, h } = fresh();
  for (let k = 0; k < 20; k++) {
    const ids = drawCards(p, h, Math.random);
    assert.equal(new Set(ids).size, 3);
    assert.ok(ids.every((id) => cardInfo(id, p, h).ok));
  }
  assert.ok(!drawCards(p, h).includes("repair"), "nothing to repair at full health");
});

test("a draw includes an affordable card whenever one exists", () => {
  const { p, h } = fresh();
  p.points = 11; // only Kinetic (10, needs 11) is affordable
  for (let k = 0; k < 50; k++) assert.ok(drawCards(p, h, Math.random).some((id) => cardInfo(id, p, h).affordable));
});

test("maxed or useless cards are not offered", () => {
  const { p, h } = fresh();
  while (p.weapon.incKinetic());
  p.perks.speed = STACK_MAX;
  assert.equal(cardInfo("kinetic", p, h).ok, false);
  assert.equal(cardInfo("speed", p, h).ok, false);
  h.forEach((x) => { x.shield = 1; });
  assert.equal(cardInfo("shield", p, h).ok, false);
  for (let k = 0; k < 30; k++) assert.ok(!drawCards(p, h, Math.random).some((id) => ["kinetic", "speed", "shield"].includes(id)));
  assert.equal(p.weapon.level_kinetic, MAX_UPGRADE);
});

test("buying charges exactly the price and applies the card", () => {
  const { p, h } = fresh();
  p.points = 100;
  assert.ok(applyCard("kinetic", p, h));
  assert.equal(p.points, 90);
  assert.equal(p.weapon.level_kinetic, 2);
  h[2].lives = 2; h[1].lives = 3;
  assert.ok(applyCard("repair", p, h));
  assert.deepEqual(h.map((x) => x.lives), [4, 3, 3, 4]); // the most damaged hutch gained one
  assert.equal(p.points, 60);
  const speed = p.maxspeed;
  assert.ok(applyCard("speed", p, h));
  assert.ok(p.maxspeed > speed && p.perks.speed === 1);
  assert.equal(p.points, 20);
  assert.equal(applyCard("splash", p, h), false); // 60 > 20
  assert.equal(p.points, 20);
});

test("a shield blocks exactly one hit", () => {
  const { p, h } = fresh();
  p.points = 100;
  assert.ok(applyCard("shield", p, h));
  assert.equal(h[0].loseLife(2), false);
  assert.equal(h[0].lives, 4);
  assert.equal(h[0].loseLife(2), true);
  assert.equal(h[0].lives, 2);
});

test("speed and splash stack to three and get dearer", () => {
  const { p, h } = fresh();
  p.points = 1000;
  const costs = [];
  for (let k = 0; k < 3; k++) { costs.push(cardInfo("splash", p, h).cost); assert.ok(applyCard("splash", p, h)); }
  assert.deepEqual(costs, [60, 80, 100]);
  assert.equal(applyCard("splash", p, h), false);
});

test("perks and shields survive a save, and old saves still load", () => {
  const a = fresh();
  a.p.points = 1000;
  applyCard("speed", a.p, a.h); applyCard("splash", a.p, a.h); applyCard("shield", a.p, a.h);
  const v = validSave(JSON.parse(JSON.stringify(makeSave(3, a.p, a.h))), 27);
  const b = fresh();
  applySave(v, b.p, b.h);
  assert.deepEqual(b.p.perks, { speed: 1, splash: 1 });
  assert.equal(b.p.maxspeed, a.p.maxspeed);
  assert.deepEqual(b.h.map((x) => x.shield), [1, 1, 1, 1]);
  const old = validSave({ level: 3, score: 5, points: 1, up: [1, 1, 1], lives: [4, 4, 4, 4] }, 27);
  assert.deepEqual(old.perks, { speed: 0, splash: 0 });
  assert.deepEqual(old.shield, [0, 0, 0, 0]);
});

test("every card has a name and description", () => {
  const { p, h } = fresh();
  for (const id of CARD_IDS) { const c = cardInfo(id, p, h); assert.ok(c.name && c.desc); }
});
