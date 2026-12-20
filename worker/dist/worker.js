// js/config.js
var DEG = Math.PI / 180, FONT = '"Comic Sans MS", "Comic Neue", cursive', SMALL_FONT = `19px ${FONT}`, BIG_FONT = `40px ${FONT}`;

// js/entities.js
var LEVELS = [
  [3, 0.2],
  [5, 0.4],
  [7, 0.5],
  [10, 0.6],
  [14, 0.6],
  [20, 0.6],
  [25, 0.7],
  [30, 0.7],
  [40, 0.8],
  [50, 0.85],
  [65, 0.9],
  [70, 1],
  [80, 1.2],
  [90, 1.3],
  [120, 1.4],
  [150, 1.6],
  [200, 1.8],
  [250, 1.9],
  [300, 2],
  [350, 2.1],
  [400, 2.2],
  [450, 2.4],
  [500, 2.6],
  [550, 3],
  [600, 3.3],
  [650, 3.9],
  [700, 4.1]
];
var ENEMY_TYPES = [
  { tex: "chick", scale: 0.3 * 0.7, squash: !0, lives: 1, damage: 1, value: 1 },
  { tex: "chicken", scale: 0.6 * 0.7, squash: !1, lives: 2, damage: 1, value: 1 },
  { tex: "turkey", scale: 0.6 * 0.7, squash: !1, lives: 6, damage: 1, value: 1 },
  // Runner: a fast green chick that zig-zags (level 3 on). Splitter: a purple chicken that bursts into chicks (level 6 on).
  { tex: "chick", scale: 0.3 * 0.7, squash: !0, lives: 1, damage: 1, value: 2, speedMul: 1.7, zig: 2.5, tint: [0.55, 1, 0.55] },
  { tex: "chicken", scale: 0.6 * 0.7, squash: !1, lives: 3, damage: 1, value: 2, split: 3, tint: [0.8, 0.55, 1] }
], [CHICK, CHICKEN, TURKEY, RUNNER, SPLITTER] = ENEMY_TYPES;
var BOSS_TYPE = { tex: "turkeyboss", scale: 1 * 0.7, squash: !1, lives: 10, damage: 2, value: 10 };
var PEN = { l: 1280 * 0.15 + 26, r: 1280 * 0.85 - 26, t: 720 * 0.15 + 10, b: 720 * 0.85 - 80 };

// js/leaderboard.js
var NAME_MAX = 12, BAD = ["fuck", "shit", "cunt", "nigg", "bitch", "whore", "slut", "twat", "wank"];
function cleanName(raw) {
  return String(raw ?? "").replace(/[^A-Za-z0-9 _.-]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
}
function isRude(name) {
  let flat = name.toLowerCase().replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/[5$]/g, "s").replace(/[^a-z]/g, "");
  return BAD.some((w) => flat.includes(w));
}
function maxKills(level) {
  let n = 0;
  for (let i = 0; i < level; i++) n += LEVELS[Math.min(i, LEVELS.length - 1)][0];
  return Math.ceil(n * 1.6) + 30;
}
var MAX_LEVEL = 300, maxScore = (kills) => kills * 24 + 600, dayKey = (ms) => new Date(ms).toISOString().slice(0, 10), isDayKey = (s) => typeof s == "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
function validEntry(e) {
  if (!e || typeof e != "object") return null;
  let name = cleanName(e.name);
  if (name.length < 1 || isRude(name)) return null;
  let { score, level, kills } = e;
  return ![score, level, kills].every(Number.isInteger) || level < 1 || level > MAX_LEVEL || kills < 0 || kills > maxKills(level) || score < 1 || score > maxScore(kills) ? null : e.day !== void 0 && e.day !== null ? isDayKey(e.day) ? { name, score, level, kills, day: e.day } : null : { name, score, level, kills };
}

// worker/handler.js
var WORKER_VERSION = "4", WINDOW_MS = 1e4, HOURLY_MAX = 60, json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
async function hashIp(ip, salt) {
  let buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${ip}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
var validDevice = (d) => typeof d == "string" && /^[0-9a-f]{16,64}$/.test(d), ownerOf = async (env, key) => (await env.DB.prepare("SELECT owner FROM names WHERE name_key = ?").bind(key).first())?.owner ?? null;
async function suggest(env, name, owner) {
  let base = name.replace(/\d+$/, "").slice(0, NAME_MAX - 2).trim() || "player";
  for (let i = 1; i < 100; i++) {
    let cand = `${base}${i}`, o = await ownerOf(env, cand.toLowerCase());
    if (o === null || owner && o === owner) return cand;
  }
  return null;
}
async function handle(request, env, now = Date.now()) {
  let url = new URL(request.url), origin = request.headers.get("Origin") || "", allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean), headers = { "Cache-Control": "no-store", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" };
  if (allowed.includes(origin) && (headers["Access-Control-Allow-Origin"] = origin), request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: !0, service: "zombie-chickens-scores", version: WORKER_VERSION }, 200, headers);
  if (url.pathname === "/names" && request.method === "GET") {
    let name = cleanName(url.searchParams.get("name"));
    if (!name) return json({ error: "bad name" }, 400, headers);
    let dev = url.searchParams.get("device"), owner = validDevice(dev) ? await hashIp(dev, env.SALT || "zc") : "", o = await ownerOf(env, name.toLowerCase());
    return json(o === null || owner && o === owner ? { ok: !0 } : { ok: !1, suggestion: await suggest(env, name, owner) }, 200, headers);
  }
  if (url.pathname !== "/scores") return json({ error: "not found" }, 404, headers);
  if (request.method === "GET") {
    let limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20)), dayParam = url.searchParams.get("day");
    if (dayParam !== null && !isDayKey(dayParam)) return json({ error: "bad day" }, 400, headers);
    let { results } = await env.DB.prepare(
      "SELECT name, MAX(score) AS score, level, kills, ts FROM scores WHERE day IS ? GROUP BY name_key ORDER BY score DESC LIMIT ?"
    ).bind(dayParam, limit).all();
    return json(results, 200, headers);
  }
  if (request.method === "POST") {
    if (origin && !allowed.includes(origin)) return json({ error: "origin not allowed" }, 403, headers);
    let body = await request.text();
    if (body.length > 1e3) return json({ error: "too big" }, 413, headers);
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return json({ error: "bad json" }, 400, headers);
    }
    let entry = validEntry(data);
    if (!entry) return json({ error: "rejected" }, 422, headers);
    if (entry.day && entry.day !== dayKey(now) && entry.day !== dayKey(now - 864e5)) return json({ error: "wrong day" }, 422, headers);
    let day = entry.day ?? null, ip = await hashIp(request.headers.get("CF-Connecting-IP") || "unknown", env.SALT || "zc"), recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM scores WHERE ip = ? AND ts > ?").bind(ip, now - WINDOW_MS).first(), hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM scores WHERE ip = ? AND ts > ?").bind(ip, now - 36e5).first();
    if (recent.n > 0 || hour.n >= HOURLY_MAX) return json({ error: "slow down" }, 429, headers);
    let device = validDevice(data.device) ? await hashIp(data.device, env.SALT || "zc") : "", key = entry.name.toLowerCase(), o = await ownerOf(env, key);
    if (o !== null && o !== device) return json({ error: "name taken", suggestion: await suggest(env, entry.name, device) }, 409, headers);
    if (o === null && device && (await env.DB.prepare("INSERT OR IGNORE INTO names (name_key, name, owner, ts) VALUES (?, ?, ?, ?)").bind(key, entry.name, device, now).run(), await ownerOf(env, key) !== device))
      return json({ error: "name taken", suggestion: await suggest(env, entry.name, device) }, 409, headers);
    await env.DB.prepare("INSERT INTO scores (name, name_key, score, level, kills, ts, ip, day) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(entry.name, entry.name.toLowerCase(), entry.score, entry.level, entry.kills, now, ip, day).run();
    let better = await env.DB.prepare("SELECT COUNT(*) AS n FROM (SELECT MAX(score) AS m FROM scores WHERE day IS ? GROUP BY name_key) WHERE m > ?").bind(day, entry.score).first();
    return json({ ok: !0, rank: better.n + 1 }, 200, headers);
  }
  return json({ error: "method not allowed" }, 405, headers);
}

// worker/index.js
var index_default = { fetch: (request, env) => handle(request, env) };
export {
  index_default as default
};
