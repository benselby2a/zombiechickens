import test from "node:test";
import assert from "node:assert/strict";
import { FRAMES, FPS, T, R, EVENTS, eventsAt, sceneAt, TARGET, AIM, SECONDS, PRE } from "../../js/intro.js";

test("a story card, then a 10 second scene", () => {
  assert.equal(SECONDS, 10);
  assert.equal(FRAMES, Math.round(60 * (PRE + 10)));
  assert.equal(sceneAt(-1).iris, 0);
});

test("every event fires exactly once, in order", () => {
  const seen = [];
  for (let f = 0; f < FRAMES; f++) seen.push(...eventsAt(f));
  assert.deepEqual(seen, ["haunt", "tankIn", "fire", "hit", "thunder", "title", "stamp"]);
  assert.ok(EVENTS.every((e) => e.frame < FRAMES));
});

test("the egg flies to the chicken and the chicken is gone after the hit", () => {
  const hit = sceneAt(T.hit - 1 / FPS);
  assert.ok(hit.egg.visible && hit.chicken.visible);
  assert.ok(Math.hypot(hit.egg.x - TARGET.x, hit.egg.y - TARGET.y) < 15);
  assert.ok(Math.hypot(hit.chicken.x - TARGET.x, hit.chicken.y - TARGET.y) < 10);
  const after = sceneAt(T.hit + 0.1);
  assert.equal(after.chicken.visible, false);
  assert.equal(after.egg.visible, false);
  assert.ok(after.hitDone);
});

test("scope opens, tank settles and aims, blood covers, then title and stamp", () => {
  assert.equal(sceneAt(0).iris, 0);
  assert.equal(sceneAt(T.open1).iris, R);
  const s = sceneAt(T.fire);
  assert.ok(Math.abs(s.tank.turretAngle - AIM) < 1e-6);
  assert.equal(sceneAt(T.blood0).blood, 0);
  assert.equal(sceneAt(T.blood1).blood, 1);
  assert.ok(sceneAt(T.title - 0.01).titleAlpha < 0.01);
  assert.ok(sceneAt(T.stamp - 0.01).stampAge < 0);
  assert.ok(sceneAt(T.stamp + 0.5).stampAge > 0.4);
});

test("fades to black only at the end", () => {
  assert.equal(sceneAt(T.fade).fadeOut, 0);
  assert.ok(Math.abs(sceneAt(SECONDS).fadeOut - 1) < 1e-9);
});
