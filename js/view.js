// The visible area. The game world is W x H (1280x720) and always fully visible; on screens with
// a different shape the view grows past the world edges (more lawn) instead of showing black bars.
// Pure maths, no DOM: main.js feeds it the window size.
import { W, H } from "./config.js";

export const view = {
  cssW: W, cssH: H, pixelRatio: 1, scale: 1,
  x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, // visible rectangle in world units
  l: 0, r: W, t: 0, b: H, // same, shrunk by safe areas (notches): keep UI inside this
};

const MAX_PIXELS = 2.2e6; // keeps big screens fast: the canvas is rendered at a lower resolution
// Portrait (menus only on phones, the game needs landscape): zoom in so the menu is a usable size.
// Only the middle PORTRAIT_SPAN world units across are visible, the world is centred.
export const PORTRAIT_SPAN = 960;
export function computeView(cssW, cssH, dpr = 1, safe = {}) {
  const scale = cssH > cssW ? cssW / PORTRAIT_SPAN : Math.min(cssW / W, cssH / H);
  const w = cssW / scale;
  const h = cssH / scale;
  const x0 = (W - w) / 2;
  const y0 = (H - h) / 2;
  const pixelRatio = Math.max(0.5, Math.min(dpr, 2, Math.sqrt(MAX_PIXELS / (cssW * cssH))));
  Object.assign(view, {
    cssW, cssH, pixelRatio, scale, x0, y0, x1: x0 + w, y1: y0 + h, w, h,
    l: x0 + (safe.l || 0) / scale, r: x0 + w - (safe.r || 0) / scale,
    t: y0 + (safe.t || 0) / scale, b: y0 + h - (safe.b || 0) / scale,
  });
  return view;
}

// How much farther enemies now walk than on the original 16:9 layout (exactly 1 on a 16:9 window).
// Enemy speed is multiplied by this so a wave reaches the hutches as fast as it always did,

// Client (CSS pixel) position inside a canvas rect -> world coordinates.
export const toWorld = (clientX, clientY, rect) => ({
  x: view.x0 + ((clientX - rect.left) / rect.width) * view.w,
  y: view.y0 + ((clientY - rect.top) / rect.height) * view.h,
});
