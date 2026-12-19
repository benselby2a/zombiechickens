// All drawing (BirdSwatter.cs Draw and helpers) plus the on-screen controls. Reads G, never writes
// game rules (except clearing the one-frame lightning flash).
import { W, H, DEG, FONT, SMALL_FONT, BIG_FONT, SCALE, clamp01, half } from "./config.js";
import { img, tinted } from "./assets.js";
import { G, buttons, UPGRADE_NAMES, COST, MUTE_BUTTON } from "./game.js";
import { isMuted } from "./audio.js";
import { touch, STICK_RADIUS, isTouchUI } from "./touch.js";
import { pad } from "./input.js";

let ctx;
export const initRender = (canvas) => { ctx = canvas.getContext("2d"); };


const STICKS = { move: { x: 170, y: H - 150, label: "DRIVE" }, aim: { x: W - 170, y: H - 150, label: "AIM & FIRE" } };

// ---------------------------------------------------------------- primitives
function sprite(image, x, y, angle, ox, oy, scale, alpha = 1, flip = false) {
  if (alpha <= 0 || scale <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.scale(flip ? -scale : scale, scale);
  ctx.drawImage(image, -ox, -oy);
  ctx.restore();
}

const centred = (image, x, y, scale, alpha = 1, angle = 0) =>
  sprite(image, x, y, angle, half(image.width), half(image.height), scale, alpha);

function text(str, x, y, colour, { font = SMALL_FONT, alpha = 1, align = "left", shadow = true } = {}) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = font;
  ctx.textBaseline = "top";
  ctx.textAlign = align;
  if (shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 4;
  }
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function roundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

function drawNumber(n, x1, x2, y, alpha) {
  if (n >= 10) centred(img[`t_${String(n)[0]}`], x1, y, 1.5, alpha);
  centred(img[`t_${n % 10}`], x2, y, 1.5, alpha);
}

// ---------------------------------------------------------------- shared layers
function drawBlood() {
  for (const b of G.blood) sprite(img[b.tex], b.x, b.y, b.angle, 25, 25, b.scale, (b.deathtime - G.now) / b.age);
}

function drawFog() {
  if (G.flash) {
    ctx.fillStyle = "rgba(204,204,255,0.8)";
    ctx.fillRect(0, 0, W, H);
    G.flash = false;
  }
  centred(tinted(img.fog, 0.8, 0.8, 0.8), W - G.fogpos, H / 2, 7, G.opacity - 0.4);
}

// The creature that slowly grows across the menu / game over screens.
function drawGrowingCreature(tex) {
  const t = G.now - G.endtime;
  sprite(tex, W - (t * 20) / W + 20, H - (t * 10) / H + 20, 270 * DEG, half(tex.width), half(tex.height), Math.min(t / 6000, 4));
}

function controlsPanel(lines, y) {
  const h = lines.length * 28 + 20;
  roundRect(W / 2 - 560, y, 1120, h, 14, "rgba(0,0,0,0.6)", "rgba(255,190,90,0.6)");
  lines.forEach((l, i) => text(l, W / 2, y + 12 + i * 28, i === 0 ? "#ffc864" : "white", { align: "center", font: `21px ${FONT}` }));
}

// ---------------------------------------------------------------- screens
function drawMenu() {
  drawGrowingCreature(img.chicken);
  centred(img.t_zombiechickens, W / 2, 130, 1.8);
  if (isTouchUI()) {
    text("TAP ANYWHERE TO BEGIN!", W / 2, 245, "#ffe0a0", { font: `56px ${FONT}`, align: "center" });
  } else {
    centred(img.t_pressenter, W / 2, 290, 0.9);
  }
  const goal = "Protect the hutches from the zombie chickens! Run over chicks, drive into crates for power-ups.";
  const lines = isTouchUI()
    ? ["HOW TO PLAY (TOUCH)",
      "Left thumb: drag the DRIVE stick to steer and move the tank",
      "Right thumb: drag the AIM & FIRE stick to aim; hold it down to keep firing",
      "Tap the upgrade buttons (top right) when they light up.  II = pause",
      goal]
    : ["HOW TO PLAY (KEYBOARD)",
      "Drive: ARROW KEYS or W A S D      Fire: SPACE      Turn turret: N / M or Q / E",
      "Upgrades: 1 Kinetic, 2 Power, 3 Tactics (once you have the points)",
      "Pause: P      Mute: X      Menu: ESC      Every 5th level has a BOSS!",
      pad(0) ? "Gamepad: left stick drive, right stick aim, RT fire, X / Y / B upgrades, START pause" : null,
      goal].filter(Boolean);
  controlsPanel(lines, 365);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (isTouchUI() && !standalone) {
    text("Tip: tap Share, then 'Add to Home Screen' to play full screen", W / 2, H - 70, "#ffe0a0", { align: "center" });
  }
  if (G.best.score > 0) text(`Best: ${G.best.score}  (level ${G.best.level})`, W / 2, 335, "#ffe0a0", { align: "center", font: `26px ${FONT}` });
  text("Coding: Ben Selby, Sound Effects: Tareq + Owen, Textures: Owen", W / 2, H - 34, "#ff6060", { align: "center" });
}

function drawOver() {
  drawGrowingCreature(img.turkey);
  centred(img.t_gameover, W / 2, 150, 2);
  ctx.drawImage(img.t_kills, W * 0.42, 230);
  text(String(G.player.score), W * 0.4, H - 340, G.player.css, { font: BIG_FONT });
  ctx.drawImage(img.t_levelstat, W * 0.4, 450);
  drawNumber(G.currentlevel + 1, W * 0.46, W * 0.49, H * 0.83, 1);
  text(G.newBest ? "NEW BEST SCORE!" : `Best: ${G.best.score}  (level ${G.best.level})`, W / 2, 30, G.newBest ? "#ffe060" : "#ffe0a0", { align: "center", font: `32px ${FONT}` });
  const how = isTouchUI() ? "Tap anywhere" : "Press ENTER or ESC";
  text(`${how} to return to the menu`, W / 2, H - 50, "white", { align: "center", font: `24px ${FONT}` });
}

function drawField() {
  const op = clamp01(G.opacity);
  const p = G.player;

  ctx.save();
  ctx.globalAlpha = op;
  ctx.drawImage(tinted(img.grass, 0.5, 0.5, 0.5), 0, 0, W, H);
  if (G.displayBorder) {
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, W / 50, H);
    ctx.fillRect(0, H - H / 50, W, H / 50);
    ctx.fillRect(0, 0, W, H / 50);
    ctx.fillRect(W - W / 50, 0, W / 50, H);
  }
  ctx.restore();
  drawBlood();

  for (const e of G.egen.enemies) {
    if (e && e.alive) {
      const t = img[e.tex];
      sprite(t, e.pos.x, e.pos.y, e.angle, half(t.width), half(t.height), e.scale, 1, e.angle < Math.PI);
    }
  }
  for (const e of G.egen.enemies) {
    if (e && e.alive && e.boss) {
      const w = 90, x = e.pos.x - w / 2, y = e.pos.y - 85;
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(x - 2, y - 2, w + 4, 12);
      ctx.fillStyle = "#e03030";
      ctx.fillRect(x, y, (w * Math.max(0, e.lives)) / e.maxLives, 8);
    }
  }
  for (const c of G.crates) if (c.visible) centred(img.crate, c.pos.x, c.pos.y, c.scale, op, c.angle);

  const tint = p.colour.map((v) => v / 255);
  centred(tinted(img.base, ...tint), p.pos.x, p.pos.y, p.scale, op, p.angle);
  centred(tinted(img.turret, ...tint), p.pos.x, p.pos.y, p.scale, op, p.turretAngle);

  const hut = tinted(img.hut, 0.5, 0.5, 0.5);
  for (const h of G.hutches) if (h.alive) centred(hut, h.pos.x, h.pos.y, h.scale, op, h.angle);
  for (const s of p.projectiles) if (s.alive) centred(img[s.tex], s.pos.x, s.pos.y, s.scale, 1, s.angle);
  for (const [x, y, t] of G.fences) centred(img[t], x, y, 1.5, op);
  centred(tinted(img.sight, 1, 0, 0), p.sight.x, p.sight.y, SCALE * 0.6, op);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const q of G.particles) sprite(img[q.tex], q.x, q.y, q.spin, 256, 256, q.scaling, q.alpha * q.alpha);
  ctx.restore();

  for (const h of G.hutches) {
    if (h.alive) text(String(h.lives), h.pos.x, h.pos.y - 30, "red", { font: `57px ${FONT}`, alpha: G.opacity, shadow: false });
  }
}

function drawHud() {
  const p = G.player;
  const w = p.weapon;
  const hud = { font: `22px ${FONT}` };
  text(`Points: ${p.points}`, 20, 8, "white", hud);
  text(`Level: ${G.currentlevel + 1}`, 20, 34, "white", hud);
  text(`Total Score: ${p.score}`, 20, 60, "white", hud);
  text(`Kinetic[${w.level_kinetic}] Power[${w.level_power}] Tactics[${w.level_tactics}]`, 20, 86, "#cfe3ff");
  if (!isTouchUI()) {
    text("Drive: ARROWS/WASD   Fire: SPACE   Turret: N/M   Upgrade: 1/2/3   Pause: P", W / 2, H - 28, "rgba(255,255,255,0.85)", { align: "center" });
  }
}

function drawOverlay() {
  const now = G.now;
  if (G.bossAlert > now) {
    const pulse = 0.65 + 0.35 * Math.sin(now / 90);
    text("BOSS INCOMING!", W / 2, 150, "#ff3030", { font: `bold 64px ${FONT}`, align: "center", alpha: pulse * clamp01((G.bossAlert - now) / 500) });
  }
  if (G.rest > 0) {
    const a = (G.rest - now) / 5000;
    centred(img.t_level, W * 0.47, H * 0.7, 1.5, a);
    drawNumber(G.currentlevel + 2, W * 0.56, W * 0.59, H * 0.7, a);
  }
  // Banners that zoom in and fade out.
  for (const t of G.scrolling) {
    const r = (t.deathtime - now) / t.age;
    if (!t.visible || r <= 0) continue;
    const scale = 1 / (r * 0.01 * (H / 2));
    centred(img[t.tex], W / 2, H / 2, scale, 1 / (2 * scale) - 0.4);
  }
  if (G.currentpickup) centred(img[G.currentpickup], W / 2, H / 2, 0.5, 1.8 * ((G.crateduration - now) / 5000) - 0.4);

  if (!isTouchUI()) {
    let y = 300;
    for (const t of G.player.upgrades) {
      if (t.visible) { centred(img[t.tex], W - 200, y, t.scale); y += 40; }
    }
  }
}

// ---------------------------------------------------------------- on-screen controls
function drawButtons() {
  const p = G.player;
  for (const b of buttons()) {
    if (b.action === "pause") {
      roundRect(b.x, b.y, b.w, b.h, 12, "rgba(0,0,0,0.5)", "rgba(255,255,255,0.7)");
      text(G.paused ? "▶" : "II", b.x + b.w / 2, b.y + 10, "white", { font: `bold 30px ${FONT}`, align: "center" });
    } else if (b.action === "menu") {
      roundRect(b.x, b.y, b.w, b.h, 14, "rgba(0,0,0,0.6)", "white");
      text("QUIT TO MENU", b.x + b.w / 2, b.y + 18, "white", { font: `26px ${FONT}`, align: "center" });
    } else if (b.action.startsWith("upgrade")) {
      const i = Number(b.action.slice(7));
      const lv = p.weapon.levels()[i];
      const ok = p.canUpgrade(i);
      const label = lv >= 8 ? `${UPGRADE_NAMES[i]}  MAX` : `${UPGRADE_NAMES[i]} ${lv + 1}  (${COST[lv]} pts)`;
      ctx.save();
      ctx.globalAlpha = ok ? 1 : 0.45;
      roundRect(b.x, b.y, b.w, b.h, 12, ok ? "rgba(255,140,30,0.85)" : "rgba(0,0,0,0.5)", "white");
      text(label, b.x + b.w / 2, b.y + 15, "white", { font: `22px ${FONT}`, align: "center" });
      ctx.restore();
    }
  }
}

function drawMuteButton() {
  const { x, y, w, h } = MUTE_BUTTON;
  roundRect(x, y, w, h, 12, "rgba(0,0,0,0.5)", "rgba(255,255,255,0.7)");
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  const cx = x + 20, cy = y + h / 2;
  ctx.beginPath(); // speaker
  ctx.moveTo(cx - 8, cy - 5); ctx.lineTo(cx - 2, cy - 5); ctx.lineTo(cx + 6, cy - 12);
  ctx.lineTo(cx + 6, cy + 12); ctx.lineTo(cx - 2, cy + 5); ctx.lineTo(cx - 8, cy + 5);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  if (isMuted()) {
    ctx.moveTo(cx + 12, cy - 7); ctx.lineTo(cx + 24, cy + 7);
    ctx.moveTo(cx + 24, cy - 7); ctx.lineTo(cx + 12, cy + 7);
  } else {
    ctx.arc(cx + 6, cy, 9, -0.9, 0.9);
    ctx.moveTo(cx + 6 + 16 * Math.cos(0.9), cy + 16 * Math.sin(0.9));
    ctx.arc(cx + 6, cy, 16, 0.9, -0.9, true);
  }
  ctx.stroke();
  ctx.restore();
}

function drawStick(s, def) {
  const held = s.id !== null;
  const bx = held ? s.ox : def.x;
  const by = held ? s.oy : def.y;
  ctx.save();
  ctx.globalAlpha = held ? 0.7 : 0.45;
  ctx.beginPath();
  ctx.arc(bx, by, STICK_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 3;
  ctx.stroke();
  let kx = bx, ky = by;
  if (held) {
    const dx = s.x - s.ox, dy = s.y - s.oy;
    const m = Math.hypot(dx, dy);
    const k = m > STICK_RADIUS ? STICK_RADIUS / m : 1;
    kx += dx * k;
    ky += dy * k;
  }
  ctx.beginPath();
  ctx.arc(kx, ky, 34, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();
  ctx.restore();
  if (!held) text(def.label, bx, by + STICK_RADIUS + 8, "white", { align: "center", font: `22px ${FONT}` });
}

// ---------------------------------------------------------------- frame
export function render(splash) {
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, W, H);
  if (splash) {
    if (img.t_zombiechickens) centred(img.t_zombiechickens, W / 2, 250, 1.8);
    text(splash, W / 2, 430, "white", { font: `36px ${FONT}`, align: "center" });
    return;
  }
  if (G.screen === "menu") {
    drawBlood();
    drawMenu();
    drawFog();
  } else if (G.screen === "over") {
    drawBlood();
    drawOver();
    drawFog();
  } else {
    drawField();
    drawHud();
    drawFog();
    drawOverlay();
    if (isTouchUI() && !G.paused) {
      drawStick(touch.move, STICKS.move);
      drawStick(touch.aim, STICKS.aim);
    }
    if (G.paused) centred(img.t_paused, W / 2, H / 2, 1.5);
    drawButtons();
  }
  drawMuteButton();
}
