// Image loading plus derived data: tinted copies (XNA draw colour) and alpha masks.
// Images are referenced by key, e.g. img.chick, img.t_level (t_ = text images).
import { makeTankArt } from "./tank_art.js";
export const img = {};

const IMG_NAMES = [
  "egg", "chick", "chicken", "turkey", "turkeyboss", "hut", "fencevert", "fencehoriz",
  "grass", "blood", "eggsplat", "exp", "pickup", "huthit", "sight", "fog", "rain",
];
const TEXT_NAMES = [
  "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "ammo", "bomb", "coop", "desckinetic",
  "descpower", "desctactics", "gameover", "kills", "kineticupgrade", "level", "levelstat", "life",
  "paused", "powerupgrade", "pressenter", "solo", "speedboost", "tacticsupgrade", "underline",
  "upgradeavailable", "zombiechickens",
];

export function loadImage(key, src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => { img[key] = i; resolve(); };
    i.onerror = () => reject(new Error(`Failed to load ${src}`));
    i.src = src;
  });
}

export function loadAllImages() {
  return Promise.all([
    ...IMG_NAMES.map((n) => loadImage(n, `assets/img/${n}.webp`)),
    loadImage("crate", "assets/img/crate.webp"),
    ...TEXT_NAMES.map((n) => loadImage(`t_${n}`, `assets/img/t_${n}.webp`)),
  ]).then(() => Object.assign(img, makeTankArt())); // the tank is drawn in code (tank_art.js)
}

const canvasFor = (image) => {
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  return c;
};

// Copy of image with its colours multiplied by (r, g, b) in 0..1. Cached.
const tintCache = new Map();
export function tinted(image, r, g, b) {
  const key = `${image.src}|${r}|${g}|${b}`;
  let c = tintCache.get(key);
  if (c) return c;
  c = canvasFor(image);
  const x = c.getContext("2d");
  x.drawImage(image, 0, 0);
  x.globalCompositeOperation = "multiply";
  x.fillStyle = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = "destination-in";
  x.drawImage(image, 0, 0);
  tintCache.set(key, c);
  return c;
}

// Alpha mask for collision, see collision.js. Cached per image.
const maskCache = new Map();
export function mask(image) {
  let m = maskCache.get(image);
  if (m) return m;
  const c = canvasFor(image);
  const x = c.getContext("2d");
  x.drawImage(image, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const a = new Uint8Array(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  m = { w: c.width, h: c.height, a };
  maskCache.set(image, m);
  return m;
}
