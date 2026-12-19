import { test } from "node:test";
import assert from "node:assert/strict";
import { spriteMatrix, invert, compose, texturesCollide } from "../../js/collision.js";

const solid = (w, h) => ({ w, h, a: new Uint8Array(w * h).fill(1) });
// Reference: the original full scan, to prove the bounded scan finds the same pixel.
function fullScan(m1, mat1, m2, mat2) {
  const [a, b, c, d, e, f] = compose(mat1, invert(mat2));
  for (let x = 0; x < m1.w; x++) for (let y = 0; y < m1.h; y++) {
    const x2 = Math.trunc(a * x + c * y + e), y2 = Math.trunc(b * x + d * y + f);
    if (m1.a[x + y * m1.w] && x2 >= 0 && x2 < m2.w && y2 >= 0 && y2 < m2.h && m2.a[x2 + y2 * m2.w]) {
      return { x: mat1[0] * x + mat1[2] * y + mat1[4], y: mat1[1] * x + mat1[3] * y + mat1[5] };
    }
  }
  return null;
}

test("matrix maps texture centre to position and inverts", () => {
  const m = spriteMatrix(10, 20, 0.7, 2, 100, 50);
  assert.ok(Math.abs(m[0] * 5 + m[2] * 10 + m[4] - 100) < 1e-9);
  const id = compose(m, invert(m));
  [1, 0, 0, 1, 0, 0].forEach((v, i) => assert.ok(Math.abs(id[i] - v) < 1e-9));
});

test("overlapping sprites collide, separated ones do not", () => {
  const s = solid(10, 10);
  assert.ok(texturesCollide(s, spriteMatrix(10, 10, 0, 1, 50, 50), s, spriteMatrix(10, 10, 0, 1, 55, 55)));
  assert.equal(texturesCollide(s, spriteMatrix(10, 10, 0, 1, 50, 50), s, spriteMatrix(10, 10, 0, 1, 80, 50)), null);
});

test("transparent pixels never collide", () => {
  const empty = { w: 10, h: 10, a: new Uint8Array(100) };
  assert.equal(texturesCollide(empty, spriteMatrix(10, 10, 0, 1, 50, 50), solid(10, 10), spriteMatrix(10, 10, 0, 1, 50, 50)), null);
});

test("bounded scan matches the original full scan", () => {
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ring = { w: 30, h: 24, a: new Uint8Array(720).map((_, i) => ((i % 30) % 7 < 3 ? 1 : 0)) };
  const dot = solid(6, 6);
  for (let i = 0; i < 2000; i++) {
    const m1 = spriteMatrix(30, 24, rnd() * 7, 0.5 + rnd(), 100, 100);
    const m2 = spriteMatrix(6, 6, rnd() * 7, 0.5 + rnd() * 2, 80 + rnd() * 40, 80 + rnd() * 40);
    assert.deepEqual(texturesCollide(ring, m1, dot, m2), fullScan(ring, m1, dot, m2));
  }
});
