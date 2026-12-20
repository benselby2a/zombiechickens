// Upgrade cards (pure: no DOM, unit tested). After each level the player is offered three cards
// drawn from this pool and may buy one with points, or skip and keep the points. The three weapon
// tracks (Kinetic, Power, Tactics) are cards too; the rest are one-off or stackable perks.
import { COST, MAX_UPGRADE } from "./entities.js";
import { rand } from "./config.js";

export const STACK_MAX = 3; // speed and splash can be taken this many times
export const SPEED_STEP = 0.4; // tank top speed gained per speed card
const STATS = ["kinetic", "power", "tactics"];
export const CARD_IDS = [...STATS, "repair", "shield", "speed", "splash"];

const NAMES = { kinetic: "KINETIC", power: "POWER", tactics: "TACTICS", repair: "REPAIR", shield: "SHIELD", speed: "TURBO", splash: "SPLASH" };
const DESCS = {
  kinetic: "Faster shells that\npierce more chickens",
  power: "More shells in the air,\nand bigger ones",
  tactics: "Spread shots and\nmore damage per hit",
  repair: "Restore a life to your\nmost damaged hutch",
  shield: "Every hutch blocks\nthe next hit it takes",
  speed: "Tank drives faster\n(up to 3 times)",
  splash: "Shells burst and hurt\nchickens nearby",
};

const hurt = (hutches) => hutches.filter((h) => h.alive && h.lives < 4).sort((a, b) => a.lives - b.lives)[0] || null;

// What a card is right now for this player: its price, and whether it can be taken at all.
export function cardInfo(id, p, hutches) {
  const si = STATS.indexOf(id);
  let cost = 0, ok = true, level = null, max = null;
  if (si >= 0) {
    level = p.weapon.levels()[si];
    max = MAX_UPGRADE;
    ok = level < MAX_UPGRADE;
    cost = ok ? COST[level] : 0;
  } else if (id === "repair") {
    cost = 30;
    ok = !!hurt(hutches);
  } else if (id === "shield") {
    cost = 60;
    ok = hutches.some((h) => h.alive && !h.shield);
  } else {
    const n = p.perks[id];
    level = n + 1; max = STACK_MAX + 1;
    cost = (id === "speed" ? 40 : 60) + 20 * n;
    ok = n < STACK_MAX;
  }
  return { id, name: NAMES[id], desc: DESCS[id], cost, ok, level, max, affordable: ok && (si >= 0 ? p.canUpgrade(si) : cost <= p.points) };
}

// Three different cards that can be taken, always including an affordable one if any exists.
export function drawCards(p, hutches, rng = rand, n = 3) {
  const pool = CARD_IDS.filter((id) => cardInfo(id, p, hutches).ok);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picks = pool.slice(0, n);
  if (!picks.some((id) => cardInfo(id, p, hutches).affordable)) {
    const cheap = pool.slice(n).filter((id) => cardInfo(id, p, hutches).affordable);
    if (cheap.length && picks.length) picks[picks.length - 1] = cheap[0];
  }
  return picks;
}

// Buys the card: charges the points and applies it. Returns false (changing nothing) if it can't.
export function applyCard(id, p, hutches) {
  const info = cardInfo(id, p, hutches);
  if (!info.affordable) return false;
  const si = STATS.indexOf(id);
  if (si >= 0) return p.upgrade(si); // charges its own price
  p.points -= info.cost;
  if (id === "repair") hurt(hutches).lives++;
  else if (id === "shield") { for (const h of hutches) if (h.alive) h.shield = 1; }
  else if (id === "speed") { p.perks.speed++; p.maxspeed += SPEED_STEP; }
  else if (id === "splash") p.perks.splash++;
  return true;
}

// Shell burst: radius and damage of the area hit for a shell of this damage (0 = no splash).
export const splashRadius = (p) => (p.perks.splash ? 45 + 25 * p.perks.splash : 0);
export const splashDamage = (shellDmg) => Math.max(1, Math.floor(shellDmg / 2));
