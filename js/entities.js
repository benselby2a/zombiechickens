// Game objects and their rules (Tank.cs, EnemyGen.cs, Structs.cs). Pure logic, no DOM:
// textures are referenced by image key (see assets.js) so this module runs in Node tests.
import { W, H, SCALE, DEG, rand, randInt, srand, srandInt, half } from "./config.js";
import { view } from "./view.js";

export const COST = [0, 10, 20, 40, 80, 160, 320, 640, 1000];
export const MAX_UPGRADE = 8;

export class Weapon {
  constructor() {
    this.tex = "egg";
    this.speed = 6;
    this.scale = 0.3 * SCALE;
    this.passthrough = 0;
    this.maxrounds = 1;
    this.maxage = 1500;
    this.dmg = 1;
    this.shootsnd = "gun2";
    this.hitsnd = "squash";
    this.spread = 1;
    this.level_kinetic = 1;
    this.level_power = 1;
    this.level_tactics = 1;
  }
  // Each upgrade returns false when already at the maximum level.
  incKinetic() {
    if (this.level_kinetic >= MAX_UPGRADE) return false;
    switch (++this.level_kinetic) {
      case 2: this.speed = 7; break;
      case 3: this.passthrough = 2; break;
      case 4: this.passthrough = 3; break;
      case 5: this.speed = 9; break;
      case 6: this.passthrough = 4; break;
      case 7: this.speed = 12; break;
      case 8: this.passthrough = 5; break;
    }
    return true;
  }
  incPower() {
    if (this.level_power >= MAX_UPGRADE) return false;
    switch (++this.level_power) {
      case 2: this.maxrounds = 3; break;
      case 3: this.scale = 0.4 * SCALE; break;
      case 4: this.maxrounds = 6; break;
      case 5: this.scale = 0.6 * SCALE; break;
      case 6: this.maxrounds = 9; break;
      case 7: this.scale = 0.9 * SCALE; break;
      case 8: this.maxrounds = 12; break;
    }
    return true;
  }
  incTactics() {
    if (this.level_tactics >= MAX_UPGRADE) return false;
    switch (++this.level_tactics) {
      case 2: this.spread = 3; break;
      case 3: this.dmg = 2; break;
      case 4: this.dmg = 3; break;
      case 5: this.spread = 5; break;
      case 6: this.dmg = 4; break;
      case 7: this.spread = 7; break;
      case 8: this.dmg = 5; break;
    }
    return true;
  }
  levels() {
    return [this.level_kinetic, this.level_power, this.level_tactics];
  }
}

export class Projectile {
  constructor(w) {
    this.alive = false;
    this.pos = { x: 0, y: 0 };
    this.angle = 0;
    this.birthtime = 0;
    this.passthrough = w.passthrough;
    this.tex = w.tex;
    this.speed = w.speed;
    this.scale = w.scale * SCALE; // the original applies SCALE twice to shells
    this.maxage = w.maxage;
    this.hitsnd = w.hitsnd;
    this.dmg = w.dmg;
  }
}

// An on-screen text image that can be shown for a while (Text in Structs.cs).
export class Text {
  constructor(tex, scale) {
    this.visible = false;
    this.tex = tex;
    this.scale = scale;
    this.age = 0;
    this.deathtime = 0;
  }
  show(now, ms) {
    this.visible = true;
    this.age = ms;
    this.deathtime = now + ms;
  }
}

export class Player {
  constructor(x, y, colour) {
    this.pos = { x, y };
    this.angle = rand();
    this.turretAngle = this.angle;
    this.scale = 0.8 * SCALE;
    this.speed = 0.2;
    this.maxspeed = 2;
    this.colour = colour; // [r, g, b] 0..255, multiplied into the tank sprite
    this.css = `rgb(${colour.join(",")})`;
    this.score = 0;
    this.points = 0;
    this.weapon = new Weapon();
    this.projectiles = Array.from({ length: 200 }, () => new Projectile(this.weapon));
    this.tread = 0; // distance driven, animates the treads
    this.recoil = 0; // turret kick-back after firing, decays to 0
    this.perks = { speed: 0, splash: 0 }; // stackable cards (js/cards.js)
    this.upgrades = ["t_kineticupgrade", "t_powerupgrade", "t_tacticsupgrade"].map((t) => new Text(t, 0.6));
    this.sight = { x, y };
  }
  // Upgrading replaces every shell (in flight ones too), as in the original.
  restock() {
    for (let i = 0; i < this.projectiles.length; i++) this.projectiles[i] = new Projectile(this.weapon);
  }
  // i: 0 kinetic, 1 power, 2 tactics. Returns true and charges points if bought.
  upgrade(i) {
    const w = this.weapon;
    const ok = i === 0 ? w.incKinetic() : i === 1 ? w.incPower() : w.incTactics();
    this.restock();
    if (ok) this.points -= COST[w.levels()[i] - 1];
    return ok;
  }
  canUpgrade(i) {
    const lv = this.weapon.levels()[i];
    return lv < MAX_UPGRADE && COST[lv] < this.points; // as in the original: you need one point more than the price
  }
  incmax() {
    if (this.maxspeed < 8 && this.weapon.speed > this.maxspeed) this.maxspeed++;
  }
  shellAngle(j) {
    const shell = j + 1;
    const mid = half(this.weapon.spread + 1);
    if (shell === mid) return this.turretAngle;
    if (shell > mid) return this.turretAngle + 4 * DEG * (shell - mid);
    return this.turretAngle - 4 * DEG * (mid - shell);
  }
  // Launches at most one shell per call. The (int)now % 3 check is the original's fire-rate limit.
  fire(now) {
    if (Math.trunc(now) % 3 !== 0) return false;
    const w = this.weapon;
    for (let i = 0; i < w.maxrounds; i += w.spread) {
      for (let j = 0; j < w.spread; j++) {
        const p = this.projectiles[i + j];
        if (!p.alive) {
          p.angle = this.shellAngle(j);
          p.pos.x = this.pos.x + Math.sin(p.angle) * 6;
          p.pos.y = this.pos.y - Math.cos(p.angle) * 6;
          p.birthtime = now;
          p.alive = true;
          p.passthrough = w.passthrough;
          return true;
        }
      }
    }
    return false;
  }
}

export class Hutch {
  constructor(x, y) {
    this.pos = { x, y };
    this.lives = 4;
    this.alive = true;
    this.scale = SCALE;
    this.angle = 0;
    this.hit = 0; // frames of hit-shake left
    this.shield = 0; // 1 = blocks the next hit (shield card)
  }
  // Returns false if a shield absorbed the hit.
  loseLife(n = 1) {
    if (this.shield > 0) { this.shield--; return false; }
    this.lives -= n;
    if (this.lives <= 0) this.alive = false;
    return true;
  }
}

// Every 5th level has a boss: the turkey boss art in the original was never used in play.
export const BOSS_EVERY = 5;

export class Level {
  constructor(maxenemy, enemyspeed, boss = false) {
    this.maxenemy = maxenemy;
    this.bossAt = boss ? Math.floor(maxenemy / 2) : -1; // spawn index of the boss, -1 for none
    this.enemyspeed = enemyspeed;
    this.currentenemy = 0;
    this.kills = 0;
  }
  killEnemy() {
    if (this.maxenemy > 0) this.kills++;
  }
  get done() {
    return this.kills >= this.maxenemy;
  }
}

// [enemy count, max extra speed] per level.
export const LEVELS = [
  [3, 0.2], [5, 0.4], [7, 0.5], [10, 0.6], [14, 0.6], [20, 0.6], [25, 0.7], [30, 0.7], [40, 0.8],
  [50, 0.85], [65, 0.9], [70, 1], [80, 1.2], [90, 1.3], [120, 1.4], [150, 1.6], [200, 1.8],
  [250, 1.9], [300, 2], [350, 2.1], [400, 2.2], [450, 2.4], [500, 2.6], [550, 3], [600, 3.3],
  [650, 3.9], [700, 4.1],
];

const DEATH_SOUNDS = ["c0", "c2", "c3", "c4", "c5", "t0", "t1"];
export const ENEMY_TYPES = [
  { tex: "chick", scale: 0.3 * SCALE, squash: true, lives: 1, damage: 1, value: 1 },
  { tex: "chicken", scale: 0.6 * SCALE, squash: false, lives: 2, damage: 1, value: 1 },
  { tex: "turkey", scale: 0.6 * SCALE, squash: false, lives: 6, damage: 1, value: 1 },
  // Runner: a fast green chick that zig-zags (level 3 on). Splitter: a purple chicken that bursts into chicks (level 6 on).
  { tex: "chick", scale: 0.3 * SCALE, squash: true, lives: 1, damage: 1, value: 2, speedMul: 1.7, zig: 2.5, tint: [0.55, 1, 0.55] },
  { tex: "chicken", scale: 0.6 * SCALE, squash: false, lives: 3, damage: 1, value: 2, split: 3, tint: [0.8, 0.55, 1] },
];
const [CHICK, CHICKEN, TURKEY, RUNNER, SPLITTER] = ENEMY_TYPES;
export const RUNNER_FROM = 2, SPLITTER_FROM = 5; // level indexes where they start to appear

// Which type a spawn roll (0-99) gives on this level. Level 1-2 keep the original mix.
export function enemyType(levelIndex, v) {
  if (v > 95) return TURKEY;
  if (v > 90 || (v > 85 && levelIndex < SPLITTER_FROM)) return CHICKEN;
  if (v > 85) return SPLITTER;
  if (v > 70 && levelIndex >= RUNNER_FROM) return RUNNER;
  return CHICK;
}

// Sideways step this frame for a zig-zagging enemy (0 for the rest), perpendicular to its heading.
export const zigStep = (e) => (e.zig ? Math.sin(e.age * 0.09 + e.phase) * e.zig : 0);
// Slower and tougher than a turkey; costs a hutch two lives if it gets through.
export const BOSS_TYPE = { tex: "turkeyboss", scale: 1.0 * SCALE, squash: false, lives: 10, damage: 2, value: 10 };
export const bossLives = (tier) => BOSS_TYPE.lives + 4 * tier;

export class EnemyGen {
  constructor() {
    this.enemies = [null];
    this.speed = 0.5;
    this.levelIndex = 0; // set by the game: decides which enemy types can appear
  }
  setupEnemies(num, s) {
    const temp = new Array(num).fill(null);
    if (num >= this.enemies.length) this.enemies.forEach((e, i) => { temp[i] = e; });
    this.enemies = temp;
    this.speed = s;
  }
  // Returns the new enemy, or null if every slot is busy. tier = how many bosses came before.
  spawnOne(boss = false, tier = 0, corner = null) {
    const i = this.enemies.findIndex((e) => !e || !e.alive);
    if (i < 0) return null;
    return (this.enemies[i] = this.makeEnemy(boss, tier, corner));
  }
  // Enemies appear just outside a random corner of the original 1280x720 field (not the far edge
  // of a wide window) and fade in as they walk across it in a straight line.
  makeEnemy(boss = false, tier = 0, corner = null) {
    const v = srandInt(100);
    const type = boss ? BOSS_TYPE : enemyType(this.levelIndex, v);
    const n = srand();
    const out = 30;
    let x = -out, y = -out, angle = 100;
    const c = corner ?? (n <= 0.25 ? 1 : n <= 0.5 ? 2 : n <= 0.75 ? 3 : 0); // 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left
    if (c === 1) { x = W + out; y = -out; angle = 215; }
    else if (c === 2) { x = W + out; y = H + out; angle = 285; }
    else if (c === 3) { x = -out; y = H + out; angle = 30; }
    return this.build(type, boss, tier, x, y, angle);
  }
  // r: the random source (the spawn stream, or plain Math.random for chicks that burst from a splitter,
  // which depend on how you play and so must not disturb the seeded sequence).
  build(type, boss, tier, x, y, angle, r = srand) {
    const ri = (n) => Math.floor(r() * n);
    const lives = boss ? bossLives(tier) : type.lives;
    return {
      pos: { x: x + ri(30) - 5, y: y + ri(30) - 5 },
      angle: (angle + ri(40)) * DEG,
      speed: (r() * this.speed + 0.1) * (boss ? 0.7 : 1) * (type.speedMul || 1),
      alive: true,
      age: 0, // updates since spawning; drives the fade-in
      phase: r() * 6.28, // offsets the waddle so a flock doesn't move in step
      flash: 0, // frames of white hit flash left
      tex: type.tex,
      scale: type.scale,
      squashable: type.squash,
      lives,
      maxLives: lives,
      boss,
      damage: type.damage, // hutch lives lost when it gets through
      value: type.value, // score and points for killing it
      tint: type.tint || null, // colour multiply when drawn (runner green, splitter purple)
      zig: type.zig || 0, // sideways wobble amplitude
      split: type.split || 0, // chicks it bursts into when killed
      bonus: false, // true for chicks from a splitter: they do not count towards the level's enemy total
      deathNoise: DEATH_SOUNDS[ri(DEATH_SOUNDS.length)],
      mat: null, // collision matrix, refreshed each update
    };
  }
  // The chicks a dead splitter bursts into. They fan out from where it died and take any free
  // slot (or a new one), since they are extra to the level's enemy count.
  spawnChicks(parent) {
    const out = [];
    for (let k = 0; k < parent.split; k++) {
      const c = this.build(CHICK, false, 0, parent.pos.x, parent.pos.y, 0, Math.random);
      c.pos = { x: parent.pos.x + (k - 1) * 22, y: parent.pos.y + (k % 2) * 14 - 7 };
      c.angle = parent.angle + (k - (parent.split - 1) / 2) * 0.7;
      c.bonus = true;
      c.age = 60; // already faded in
      const i = this.enemies.findIndex((e) => !e || !e.alive);
      if (i < 0) this.enemies.push(c); else this.enemies[i] = c;
      out.push(c);
    }
    return out;
  }
  killEnemy(i) {
    this.enemies[i].alive = false;
    return this.enemies[i].deathNoise;
  }
  // Returns the death sound if the hit killed it, otherwise null.
  hitEnemy(i, dmg) {
    this.enemies[i].lives -= dmg;
    return this.enemies[i].lives <= 0 ? this.killEnemy(i) : null;
  }
  killAll() {
    for (const e of this.enemies) if (e) e.alive = false;
  }
}

// Removes items failing keep() in place (no new array each frame).
export function prune(arr, keep) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (keep(arr[i])) arr[j++] = arr[i];
  arr.length = j;
}

// The tank stays inside the fenced pen (shells and enemies are not stopped by it). The numbers are
// the inner edges of the fence rails as drawn: sides at 15% and 85% of the width, rails at the top
// and bottom. The tank's rotated footprint is kept fully inside.
export const PEN = { l: W * 0.15 + 26, r: W * 0.85 - 26, t: H * 0.15 + 10, b: H * 0.85 - 80 };
// Crates are kept where the tank can reach them: inside the pen (the tank is fenced in, a crate
// dropped by a kill outside it could never be collected), a little in from the rails.
export function crateSpot(pos, inset = 45) {
  return {
    x: Math.min(Math.max(pos.x, PEN.l + inset), PEN.r - inset),
    y: Math.min(Math.max(pos.y, PEN.t + inset), PEN.b - inset),
  };
}
export function clampToPen(p) {
  const hl = 79.5 * p.scale, hw = 44 * p.scale; // half hull length and width in world units
  const s = Math.abs(Math.sin(p.angle)), c = Math.abs(Math.cos(p.angle));
  const ex = s * hl + c * hw, ey = c * hl + s * hw;
  p.pos.x = Math.min(Math.max(p.pos.x, PEN.l + ex), PEN.r - ex);
  p.pos.y = Math.min(Math.max(p.pos.y, PEN.t + ey), PEN.b - ey);
}

// Frames the game holds still when this enemy dies (hit-stop): bigger enemies hit harder.
export const hitStop = (e) => (e.boss ? 6 : e.tex === "turkey" ? 2 : e.tex === "chicken" ? 1 : 0);

// Score multiplier for a kill streak (points for upgrades are not multiplied).
export const comboMultiplier = (n) => (n >= 30 ? 4 : n >= 15 ? 3 : n >= 5 ? 2 : 1);
