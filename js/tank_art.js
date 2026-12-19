// Cartoon tank art drawn in code, in the style of the chickens and hutches: thick black outlines,
// chunky rounded shapes, flat colour with a little shading. Same sizes and layout as the original
// sprites (base 88x159, turret 52x91, pointing up), so collision and the tank's draw code are unchanged.
// Drawn near-white so the player's colour tint (a multiply) colours the whole tank.
function sheet(w, h, name, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.src = name; // tinted() caches by `src`
  const x = c.getContext("2d");
  x.lineJoin = x.lineCap = "round";
  draw(x);
  return c;
}

const INK = "#161010";
function blob(x, px, py, w, h, r, fill, line = 4) {
  x.beginPath();
  x.roundRect(px, py, w, h, r);
  x.fillStyle = fill;
  x.fill();
  x.lineWidth = line;
  x.strokeStyle = INK;
  x.stroke();
}
// Lighter top-left and darker bottom edge give the flat shapes a bit of volume.
function shade(x, px, py, w, h, r) {
  x.save();
  x.beginPath();
  x.roundRect(px, py, w, h, r);
  x.clip();
  const g = x.createLinearGradient(px, py, px + w * 0.6, py + h);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(0,0,0,0.28)");
  x.fillStyle = g;
  x.fillRect(px, py, w, h);
  x.fillStyle = "rgba(255,255,255,0.55)";
  x.beginPath();
  x.roundRect(px + 5, py + 5, Math.max(4, w * 0.22), h - 14, 4);
  x.fill();
  x.restore();
}
const rivet = (x, cx, cy) => { x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, 2.2, 0, Math.PI * 2); x.fill(); };

export function makeTankArt() {
  const base = sheet(88, 159, "tank-base", (x) => {
    for (const tx of [3, 65]) { // treads: pale rubber with a bumpy outline (links are animated in render.js)
      blob(x, tx, 4, 20, 151, 10, "#e6e6e6", 4);
      x.fillStyle = "rgba(0,0,0,0.12)";
      x.fillRect(tx + 11, 10, 6, 139);
    }
    blob(x, 16, 16, 56, 128, 16, "#ffffff", 5); // hull
    shade(x, 16, 16, 56, 128, 16);
    blob(x, 24, 118, 40, 18, 6, "#d8d8d8", 3); // engine grille at the back
    x.strokeStyle = INK;
    x.lineWidth = 2;
    for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(30, 123 + i * 5); x.lineTo(58, 123 + i * 5); x.stroke(); }
    for (const hx of [27, 61]) { // headlights
      x.beginPath(); x.arc(hx, 27, 6, 0, Math.PI * 2);
      x.fillStyle = "#fff"; x.fill(); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
    }
    rivet(x, 24, 62); rivet(x, 64, 62); rivet(x, 24, 108); rivet(x, 64, 108);
  });
  const turret = sheet(52, 91, "tank-turret", (x) => {
    blob(x, 21, 3, 10, 44, 4, "#f2f2f2", 4); // barrel
    x.fillStyle = "rgba(0,0,0,0.2)";
    x.fillRect(27, 10, 3, 34);
    blob(x, 17, 2, 18, 12, 5, "#d4d4d4", 4); // muzzle ring
    blob(x, 3, 38, 46, 50, 17, "#ffffff", 5); // turret body
    shade(x, 3, 38, 46, 50, 17);
    rivet(x, 11, 78); rivet(x, 41, 78);
  });
  return { base, turret };
}

// Googly eyes on the turret roof, drawn untinted over the sprite in the turret's own space
// (origin = turret centre, pointing up). The pupils look along the barrel.
export function drawTankEyes(ctx, scale, blink = 0) {
  ctx.save();
  ctx.scale(scale, scale);
  for (const ex of [-9.5, 9.5]) {
    const cx = ex, cy = 24; // centre of the turret body is about y = +18 from the turret centre
    ctx.beginPath(); ctx.ellipse(cx, cy, 8.5, 9.5 * (1 - 0.85 * blink), 0, 0, Math.PI * 2);
    ctx.fillStyle = "#fffdf6"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    if (blink < 0.6) {
      ctx.strokeStyle = "rgba(210,40,40,0.7)"; ctx.lineWidth = 1; // bloodshot veins, like the chickens
      ctx.beginPath(); ctx.moveTo(cx - 7, cy + 2); ctx.lineTo(cx - 3, cy + 1); ctx.moveTo(cx + 7, cy - 3); ctx.lineTo(cx + 3, cy - 2); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy - 3, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx - 1, cy - 4.4, 1.1, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
