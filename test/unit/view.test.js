import { test } from "node:test";
import assert from "node:assert/strict";
import { computeView, toWorld, pace, view } from "../../js/view.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("16:9 window shows exactly the world", () => {
  computeView(1920, 1080, 1);
  near(view.x0, 0); near(view.y0, 0); near(view.x1, 1280); near(view.y1, 720);
});

test("wider and taller windows extend the view evenly, never crop the world", () => {
  computeView(2000, 1000, 1); // wider than 16:9
  assert.ok(view.x0 < 0 && view.x1 > 1280);
  near(view.y0, 0);
  computeView(1024, 768, 1); // iPad shape: taller
  assert.ok(view.y0 < 0 && view.y1 > 720);
  near(view.x0, 0);
  near(view.x0 + view.x1, 1280); // centred on the world
  near(view.y0 + view.y1, 720);
});

test("safe areas shrink the UI rectangle only", () => {
  computeView(1000, 500, 1, { l: 40, r: 40, t: 0, b: 20 });
  assert.ok(view.l > view.x0 && view.r < view.x1 && view.b < view.y1);
  near(view.t, view.y0);
});

test("pixel ratio is capped for speed on big screens", () => {
  computeView(1366, 1024, 2);
  assert.ok(view.pixelRatio < 2 && view.pixelRatio > 1);
  computeView(800, 450, 3);
  near(view.pixelRatio, 2);
});

test("client coordinates map to world coordinates", () => {
  computeView(1024, 768, 1);
  const rect = { left: 0, top: 0, width: 1024, height: 768 };
  const c = toWorld(512, 384, rect);
  near(c.x, 640); near(c.y, 360);
  const tl = toWorld(0, 0, rect);
  near(tl.x, view.x0); near(tl.y, view.y0);
  computeView(1280, 720, 1);
});

test("enemy pace compensates for the extra distance on other screen shapes", () => {
  computeView(1920, 1080, 1);
  near(pace(), 1); // 16:9: exactly the original speed
  computeView(2520, 1080, 1); // ultrawide
  assert.ok(pace() > 1.2 && pace() < 1.35);
  computeView(1024, 768, 1);
  assert.ok(pace() > 1 && pace() < 1.1);
  computeView(1280, 720, 1);
});
