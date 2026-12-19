// Pointer input: virtual thumbsticks for touch, plus taps/clicks on on-screen buttons
// (mouse too). Coordinates are converted to game space (W x H).
import { W, H } from "./config.js";

export const STICK_RADIUS = 80;
const stick = () => ({ id: null, ox: 0, oy: 0, x: 0, y: 0 });
export const touch = { active: false, move: stick(), aim: stick() };
const coarse = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
// True on touch devices, or once the player has touched the screen: show touch controls.
export const isTouchUI = () => coarse || touch.active;

let canvas = null;
let hitButton = () => null; // (x, y) -> action name or null, supplied by game.js
let onFirstPointer = () => {};
const actions = [];

export const setHitButton = (fn) => { hitButton = fn; };
export const setOnFirstPointer = (fn) => { onFirstPointer = fn; };
export const takeActions = () => actions.splice(0);

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

// Stick vector clipped to length 1, or null when not held.
export function stickVector(s) {
  if (s.id === null) return null;
  const dx = (s.x - s.ox) / STICK_RADIUS;
  const dy = (s.y - s.oy) / STICK_RADIUS;
  const m = Math.hypot(dx, dy);
  return m > 1 ? { x: dx / m, y: dy / m } : { x: dx, y: dy };
}

export function initTouch(c) {
  canvas = c;
  c.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    c.focus();
    if (e.pointerType !== "mouse") touch.active = true;
    if (onFirstPointer()) return;
    const p = toGame(e);
    const action = hitButton(p.x, p.y);
    if (action) { actions.push(action); return; }
    if (e.pointerType === "mouse") return;
    const s = p.x < W / 2 ? touch.move : touch.aim;
    if (s.id !== null) return;
    try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    Object.assign(s, { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y });
  });
  c.addEventListener("pointermove", (e) => {
    for (const s of [touch.move, touch.aim]) {
      if (s.id === e.pointerId) Object.assign(s, toGame(e));
    }
  });
  const end = (e) => {
    for (const s of [touch.move, touch.aim]) if (s.id === e.pointerId) s.id = null;
  };
  c.addEventListener("pointerup", end);
  c.addEventListener("pointercancel", end);
}
