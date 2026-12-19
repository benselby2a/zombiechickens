import test from "node:test";
import assert from "node:assert/strict";
import { THEMES, BLOOD_MOON, themeFor } from "../../js/themes.js";

test("themes change every two levels, cycle, and boss levels are a blood moon", () => {
  assert.equal(themeFor(0), THEMES[0]);
  assert.equal(themeFor(1), THEMES[0]);
  assert.equal(themeFor(2), THEMES[1]);
  assert.equal(themeFor(2 * THEMES.length), THEMES[0]);
  assert.equal(themeFor(4, true), BLOOD_MOON);
  assert.equal(themeFor(-1), THEMES[0]);
});

test("every theme is complete and distinct", () => {
  const all = [...THEMES, BLOOD_MOON];
  assert.equal(new Set(all.map((t) => t.name)).size, all.length);
  for (const t of all) {
    assert.equal(t.ground.length, 3);
    assert.equal(t.ambient.length, 3);
    assert.ok(["rain", "leaves", "mist", "storm", "embers"].includes(t.weather));
    assert.ok(t.fog >= 0 && t.fog <= 1 && t.storm >= 0);
  }
});
