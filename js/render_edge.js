// Decoration around the edge of the field, different for each level theme: meadow flowers and tall grass,
// autumn leaf piles and hanging branches, misty-night dead trees, muddy-storm puddles and reeds, blood-moon
// thorns. Drawn once per theme and screen size into an offscreen canvas, then just blitted every frame.
import { view } from "./view.js";
import { G } from "./game.js";

let cache = { key: "", canvas: null };

function rng(seed) { // small deterministic generator, so the decoration is the same every time
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tuft(c, x, y, s, col, r) {
  c.strokeStyle = col;
  c.lineWidth = Math.max(1.5, s / 9);
  c.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.28 + (r() - 0.5) * 0.2, len = s * (0.7 + r() * 0.5);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.6, x + Math.cos(a) * len + (r() - 0.5) * 8, y + Math.sin(a) * len);
    c.stroke();
  }
}

function flower(c, x, y, s, col) {
  c.strokeStyle = "#2f5a2a";
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s); c.stroke();
  c.fillStyle = col;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.beginPath(); c.arc(x + Math.cos(a) * s * 0.25, y - s + Math.sin(a) * s * 0.25, s * 0.2, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = "#ffe36b";
  c.beginPath(); c.arc(x, y - s, s * 0.12, 0, Math.PI * 2); c.fill();
}

function bush(c, x, y, s, cols, r) {
  for (let i = 0; i < 9; i++) {
    c.fillStyle = cols[Math.floor(r() * cols.length)];
    c.beginPath(); c.arc(x + (r() - 0.5) * s * 1.4, y + (r() - 0.5) * s * 0.8, s * (0.3 + r() * 0.3), 0, Math.PI * 2); c.fill();
  }
}

function leafPile(c, x, y, s, cols, r) {
  for (let i = 0; i < 40; i++) {
    c.fillStyle = cols[Math.floor(r() * cols.length)];
    c.save();
    c.translate(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s * 0.9);
    c.rotate(r() * 6.28);
    c.beginPath(); c.ellipse(0, 0, s * 0.14, s * 0.07, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

function branch(c, x, y, len, ang, depth, col, r, leaf) {
  if (depth <= 0 || len < 6) {
    if (leaf) { c.fillStyle = leaf[Math.floor(r() * leaf.length)]; c.beginPath(); c.arc(x, y, 5 + r() * 5, 0, Math.PI * 2); c.fill(); }
    return;
  }
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  c.strokeStyle = col;
  c.lineWidth = Math.max(1.5, depth * 1.8);
  c.lineCap = "round";
  c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
  const n = depth > 2 ? 2 : 2 + (r() > 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) branch(c, x2, y2, len * (0.66 + r() * 0.12), ang + (i - (n - 1) / 2) * (0.5 + r() * 0.3), depth - 1, col, r, leaf);
}

function reeds(c, x, y, s, r) {
  for (let i = 0; i < 6; i++) {
    const dx = (i - 3) * 7 + (r() - 0.5) * 5, h = s * (0.7 + r() * 0.5), lean = (r() - 0.5) * 14;
    c.strokeStyle = "#5d6b3a"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx + lean * 0.3, y - h * 0.6, x + dx + lean, y - h); c.stroke();
    c.fillStyle = "#4a3320";
    c.beginPath(); c.ellipse(x + dx + lean, y - h - 6, 3.5, 10, 0, 0, Math.PI * 2); c.fill();
  }
}

function puddle(c, x, y, rx, ry) {
  c.fillStyle = "rgba(40,34,30,0.55)";
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "rgba(190,205,225,0.35)"; c.lineWidth = 2;
  c.beginPath(); c.ellipse(x - rx * 0.1, y - ry * 0.15, rx * 0.7, ry * 0.55, 0, 0.2, Math.PI * 1.3); c.stroke();
}

// Walks the four edges, calling put(x, y, side) at irregular spacing. depth is how far in from the edge it may sit.
function along(r, put, step = 110) {
  const x0 = view.x0, x1 = view.x1, y0 = view.y0, y1 = view.y1;
  for (let x = x0 - 20; x < x1 + 20; x += step * (0.6 + r() * 0.8)) { put(x, y1 - 4 - r() * 26, "b"); put(x + step * 0.4, y0 + 4 + r() * 26, "t"); }
  for (let y = y0 + 60; y < y1 - 50; y += step * (0.9 + r() * 0.9)) { put(x0 + 4 + r() * 28, y, "l"); put(x1 - 4 - r() * 28, y, "r"); }
}

const PAINT = {
  "DUSK MEADOW"(c, r) {
    along(r, (x, y, side) => {
      tuft(c, x, y, 34 + r() * 26, r() > 0.5 ? "#3f7a3a" : "#336b34", r);
      if (r() > 0.55) flower(c, x + 14, y, 22 + r() * 12, ["#f2f2f2", "#ffd0e8", "#cfe0ff"][Math.floor(r() * 3)]);
    }, 70);
    for (const [x, y] of [[view.x0 + 40, view.y0 + 40], [view.x1 - 40, view.y0 + 40], [view.x0 + 40, view.y1 - 36], [view.x1 - 40, view.y1 - 36]]) bush(c, x, y, 46, ["#244d28", "#2d6030", "#356b36"], r);
  },
  "AUTUMN EVENING"(c, r) {
    const cols = ["#c4541c", "#d98a1f", "#a63a14", "#e0b03a", "#7a3a14"];
    along(r, (x, y, side) => { if (r() > 0.4) leafPile(c, x, y, 40 + r() * 30, cols, r); else tuft(c, x, y, 28, "#7d6a2a", r); }, 80);
    branch(c, view.x0 - 10, view.y0 - 6, 100, 0.55, 5, "#3a2412", r, cols);
    branch(c, view.x1 + 10, view.y0 - 6, 100, Math.PI - 0.55, 5, "#3a2412", r, cols);
  },
  "MISTY NIGHT"(c, r) {
    const col = "#252c40";
    branch(c, view.x0 + 20, view.y1 + 6, 110, -1.2, 6, col, r, null);
    branch(c, view.x1 - 24, view.y1 + 6, 105, -Math.PI + 1.15, 6, col, r, null);
    branch(c, view.x0 - 6, view.y0 + 150, 80, 0.2, 5, col, r, null);
    branch(c, view.x1 + 6, view.y0 + 130, 80, Math.PI - 0.2, 5, col, r, null);
    along(r, (x, y) => tuft(c, x, y, 24, "#2a3a3a", r), 90);
    const g = c.createLinearGradient(0, view.y1 - 110, 0, view.y1); // low mist along the bottom
    g.addColorStop(0, "rgba(190,205,225,0)"); g.addColorStop(1, "rgba(190,205,225,0.28)");
    c.fillStyle = g; c.fillRect(view.x0, view.y1 - 110, view.w, 110);
  },
  "MUDDY STORM"(c, r) {
    along(r, (x, y, side) => {
      if (r() > 0.45) puddle(c, x, y - 4, 30 + r() * 34, 9 + r() * 8);
      else reeds(c, x, y, 50 + r() * 30, r);
    }, 95);
    for (const [x, y] of [[view.x0 + 60, view.y1 - 20], [view.x1 - 60, view.y1 - 20]]) puddle(c, x, y, 80, 20);
  },
  "BLOOD MOON"(c, r) {
    const col = "#1a0608";
    for (const [x, y, a] of [[view.x0, view.y0, 0.7], [view.x1, view.y0, Math.PI - 0.7], [view.x0, view.y1, -0.7], [view.x1, view.y1, -Math.PI + 0.7]]) branch(c, x, y, 100, a, 6, col, r, null);
    along(r, (x, y) => { c.fillStyle = "rgba(120,10,14,0.5)"; c.beginPath(); c.ellipse(x, y, 20 + r() * 26, 7 + r() * 6, 0, 0, Math.PI * 2); c.fill(); }, 120);
  },
};

export function drawEdgeDecor(ctx) {
  const name = G.theme.name;
  const paint = PAINT[name];
  if (!paint) return;
  const key = `${name}|${Math.round(view.x0)}|${Math.round(view.y0)}|${Math.round(view.w)}x${Math.round(view.h)}`;
  if (cache.key !== key) {
    const cv = document.createElement("canvas");
    const k = 1; // drawn at world scale; the main canvas scales it
    cv.width = Math.ceil(view.w * k); cv.height = Math.ceil(view.h * k);
    const c = cv.getContext("2d");
    c.translate(-view.x0, -view.y0);
    paint(c, rng(name.length * 7919 + Math.round(view.w)));
    // keep it all near the screen edge: fade everything out beyond a band around the border (the fence stays clear)
    const m = document.createElement("canvas");
    m.width = cv.width; m.height = cv.height;
    const mc = m.getContext("2d");
    mc.fillStyle = "#000";
    mc.fillRect(0, 0, m.width, m.height);
    mc.globalCompositeOperation = "destination-out";
    mc.filter = "blur(14px)";
    mc.fillRect(105 * k, 85 * k, m.width - 210 * k, m.height - 170 * k);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(m, 0, 0);
    cache = { key, canvas: cv };
  }
  ctx.drawImage(cache.canvas, view.x0, view.y0, view.w, view.h);
}
