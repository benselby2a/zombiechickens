// Pure per-pixel collision maths (TexturesCollide in the original). No DOM access.
// A matrix is [a, b, c, d, e, f]: X = a*u + c*v + e, Y = b*u + d*v + f.
// A mask is { w, h, a: Uint8Array } with 1 for opaque pixels.
import { half } from "./config.js";

// XNA: Translate(-origin) * RotateZ(angle) * Scale(s) * Translate(x, y), origin = texture centre.
export function spriteMatrix(w, h, angle, s, x, y) {
  const cos = Math.cos(angle) * s;
  const sin = Math.sin(angle) * s;
  const ou = half(w);
  const ov = half(h);
  return [cos, sin, -sin, cos, x - (cos * ou - sin * ov), y - (sin * ou + cos * ov)];
}

export function invert([a, b, c, d, e, f]) {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

// m2 applied after m1.
export function compose([a1, b1, c1, d1, e1, f1], [a2, b2, c2, d2, e2, f2]) {
  return [
    a2 * a1 + c2 * b1, b2 * a1 + d2 * b1,
    a2 * c1 + c2 * d1, b2 * c1 + d2 * d1,
    a2 * e1 + c2 * f1 + e2, b2 * e1 + d2 * f1 + f2,
  ];
}

// Returns the screen position of the first overlapping opaque pixel (scanning sprite 1 column by
// column, as the original does), or null. Only the part of sprite 1 that can overlap sprite 2's
// rectangle is scanned, so sprites that are near but not touching cost almost nothing.
export function texturesCollide(mask1, mat1, mask2, mat2) {
  const m = compose(mat1, invert(mat2));
  const [a, b, c, d, e, f] = m;
  const { w: w1, h: h1, a: a1 } = mask1;
  const { w: w2, h: h2, a: a2 } = mask2;
  // Sprite 2's rectangle in sprite 1's pixel space bounds the scan. It starts at -1 because
  // Math.trunc maps -0.x to 0, which counts as inside (as in the original).
  const [ia, ib, ic, id, ie, iff] = invert(m);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [u, v] of [[-1, -1], [w2, -1], [-1, h2], [w2, h2]]) {
    const x = ia * u + ic * v + ie;
    const y = ib * u + id * v + iff;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const x0 = Math.max(0, Math.floor(minX) - 1), x1End = Math.min(w1, Math.ceil(maxX) + 1);
  const y0 = Math.max(0, Math.floor(minY) - 1), y1End = Math.min(h1, Math.ceil(maxY) + 1);
  for (let x1 = x0; x1 < x1End; x1++) {
    for (let y1 = y0; y1 < y1End; y1++) {
      if (!a1[x1 + y1 * w1]) continue;
      const x2 = Math.trunc(a * x1 + c * y1 + e);
      const y2 = Math.trunc(b * x1 + d * y1 + f);
      if (x2 >= 0 && x2 < w2 && y2 >= 0 && y2 < h2 && a2[x2 + y2 * w2]) {
        return { x: mat1[0] * x1 + mat1[2] * y1 + mat1[4], y: mat1[1] * x1 + mat1[3] * y1 + mat1[5] };
      }
    }
  }
  return null;
}
