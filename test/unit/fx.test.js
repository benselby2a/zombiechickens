import { test } from "node:test";
import assert from "node:assert/strict";
import { FX, resetFx, emit, puff, updateFx, addShake, killFx, hutchDestroyedFx, light } from "../../js/fx.js";
import { Hutch, EnemyGen } from "../../js/entities.js";
import { computeView, view } from "../../js/view.js";

test("particles move, age out and are removed", () => {
  resetFx();
  emit("spark", 100, 100, 5, { life: 3, speed: 2 });
  assert.equal(FX.sparks.length, 5);
  updateFx();
  assert.ok(FX.sparks.some((s) => s.x !== 100 || s.y !== 100));
  for (let i = 0; i < 6; i++) updateFx();
  assert.equal(FX.sparks.length, 0);
});

test("lists are capped so a long fight cannot slow the game", () => {
  resetFx();
  emit("feather", 0, 0, 5000, { life: 1000 });
  assert.ok(FX.sparks.length <= 600);
  for (let i = 0; i < 500; i++) puff(0, 0);
  assert.ok(FX.smoke.length <= 160);
});

test("shake is capped, decays and resets", () => {
  resetFx();
  addShake(100);
  assert.equal(FX.shake, 24);
  for (let i = 0; i < 40; i++) updateFx();
  assert.equal(FX.shake, 0);
});

test("a boss kill is much bigger than a chick kill", () => {
  resetFx();
  killFx({ tex: "chick", value: 1 }, { x: 5, y: 5 });
  const chick = { sparks: FX.sparks.length, shake: FX.shake };
  resetFx();
  killFx({ tex: "turkeyboss", value: 10, boss: true }, { x: 5, y: 5 });
  assert.ok(FX.sparks.length > chick.sparks * 3);
  assert.ok(FX.shake > chick.shake);
  assert.equal(FX.floaters[0].text, "+10");
  assert.ok(FX.decals.length === 1 && FX.lights.length === 1);
});

test("destroying a hutch leaves a scorch mark, light and debris", () => {
  resetFx();
  hutchDestroyedFx(new Hutch(300, 300));
  assert.equal(FX.decals.length, 1);
  assert.ok(FX.sparks.some((s) => s.kind === "debris"));
  light(0, 0, 10, "1,1,1", 2);
  updateFx(); updateFx(); updateFx();
  assert.equal(FX.lights.filter((l) => l.r === 10).length, 0);
});

test("enemies spawn just outside the visible area, wherever it is", () => {
  const g = new EnemyGen();
  g.setupEnemies(40, 1);
  for (const [w, h] of [[1280, 720], [1024, 768], [2000, 900]]) {
    computeView(w, h, 1);
    for (let i = 0; i < 40; i++) {
      const e = g.makeEnemy();
      const outside = e.pos.x < view.x0 || e.pos.x > view.x1 || e.pos.y < view.y0 || e.pos.y > view.y1;
      assert.ok(outside, `${w}x${h}: spawned inside at ${e.pos.x},${e.pos.y}`);
      assert.ok(e.pos.x > view.x0 - 80 && e.pos.x < view.x1 + 80 && e.pos.y > view.y0 - 80 && e.pos.y < view.y1 + 80);
    }
  }
  computeView(1280, 720, 1);
});

test("tread marks and corpses fade out and are capped", async () => {
  const { track, corpse, confettiFx } = await import("../../js/fx.js");
  resetFx();
  track(10, 10, 0);
  corpse({ pos: { x: 5, y: 5 }, angle: 1, tex: "chick", scale: 0.3, boss: false });
  assert.equal(FX.tracks.length, 1);
  assert.equal(FX.corpses.length, 1);
  for (let i = 0; i < 270; i++) updateFx();
  assert.equal(FX.tracks.length + FX.corpses.length, 0);
  for (let i = 0; i < 500; i++) track(0, 0, 0);
  assert.ok(FX.tracks.length <= 140);
  confettiFx(1280, 720);
  assert.ok(FX.sparks.length > 50);
});
