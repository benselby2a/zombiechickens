import { test } from "node:test";
import assert from "node:assert/strict";
import { planWaves, surgeCount } from "../../js/waves.js";
import { LEVELS, comboMultiplier } from "../../js/entities.js";

test("every level's plan spawns exactly its enemy count", () => {
  LEVELS.forEach(([n], i) => {
    const plan = planWaves(i, n);
    assert.equal(plan.reduce((s, w) => s + w.count, 0), n, `level ${i + 1}`);
    assert.ok(plan.every((w) => w.count > 0));
    assert.ok(plan.filter((w) => w.kind === "surge").length <= surgeCount(i));
  });
});

test("surges are capped, come from valid corners and stay sorted calm-first", () => {
  const plan = planWaves(26, 700);
  for (const w of plan.filter((x) => x.kind === "surge")) {
    assert.ok(w.count <= 40);
    assert.ok(w.corners.every((c) => c >= 0 && c <= 3));
  }
  assert.equal(plan[0].kind, "calm");
  assert.deepEqual(planWaves(0, 3), [{ kind: "calm", count: 3, corners: null }]); // first levels: no surge
  assert.ok(planWaves(2, 7).some((w) => w.kind === "surge"));
});

test("combo multiplier steps up", () => {
  assert.deepEqual([0, 1, 4, 5, 14, 15, 29, 30, 99].map(comboMultiplier), [1, 1, 1, 2, 2, 3, 3, 4, 4]);
});
