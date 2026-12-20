// The leaderboard API (runs on Cloudflare Workers with a D1 database bound as env.DB).
//   GET  /scores?limit=20            ->  [{ name, score, level, kills, ts }]  best score per name, highest first
//   GET  /scores?day=2026-12-20      ->  the same for that day's daily run
//   POST /scores                     ->  { ok, rank }   body { name, score, level, kills[, day][, device] }
//   GET  /names?name=ben&device=ID   ->  { ok: true } or { ok: false, suggestion: "ben1" }  (is the name free for this device?)
// A name belongs to the first device (random id kept in its localStorage) that posts a score under it;
// other devices get 409 { error: "name taken", suggestion } and the game asks for another name.
// Scores are checked with js/leaderboard.js (the game's own rules). Players are only identified by
// the name they type, and each IP (stored hashed, only for rate limiting) can post once per 10 s.
import { validEntry, isDayKey, dayKey, cleanName, NAME_MAX } from "../js/leaderboard.js";

export const WORKER_VERSION = "4"; // bump to see that a deploy happened: GET / shows it
const WINDOW_MS = 10_000;
const HOURLY_MAX = 60;

const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });

async function hashIp(ip, salt) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${ip}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const validDevice = (d) => typeof d === "string" && /^[0-9a-f]{16,64}$/.test(d);

// The owner hash of a device ("" for none), and who owns a name (null if nobody does).
const ownerOf = async (env, key) => (await env.DB.prepare("SELECT owner FROM names WHERE name_key = ?").bind(key).first())?.owner ?? null;

// ben -> ben1, ben2 ...: the first variation nobody else owns.
async function suggest(env, name, owner) {
  const base = name.replace(/\d+$/, "").slice(0, NAME_MAX - 2).trim() || "player";
  for (let i = 1; i < 100; i++) {
    const cand = `${base}${i}`;
    const o = await ownerOf(env, cand.toLowerCase());
    if (o === null || (owner && o === owner)) return cand;
  }
  return null;
}

export async function handle(request, env, now = Date.now()) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" };
  if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (url.pathname === "/" && request.method === "GET") return json({ ok: true, service: "zombie-chickens-scores", version: WORKER_VERSION }, 200, headers);
  if (url.pathname === "/names" && request.method === "GET") {
    const name = cleanName(url.searchParams.get("name"));
    if (!name) return json({ error: "bad name" }, 400, headers);
    const dev = url.searchParams.get("device");
    const owner = validDevice(dev) ? await hashIp(dev, env.SALT || "zc") : "";
    const o = await ownerOf(env, name.toLowerCase());
    if (o === null || (owner && o === owner)) return json({ ok: true }, 200, headers);
    return json({ ok: false, suggestion: await suggest(env, name, owner) }, 200, headers);
  }
  if (url.pathname !== "/scores") return json({ error: "not found" }, 404, headers);

  if (request.method === "GET") {
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "20", 10) || 20));
    const dayParam = url.searchParams.get("day");
    if (dayParam !== null && !isDayKey(dayParam)) return json({ error: "bad day" }, 400, headers);
    const { results } = await env.DB.prepare(
      "SELECT name, MAX(score) AS score, level, kills, ts FROM scores WHERE day IS ? GROUP BY name_key ORDER BY score DESC LIMIT ?",
    ).bind(dayParam, limit).all();
    return json(results, 200, headers);
  }

  if (request.method === "POST") {
    if (origin && !allowed.includes(origin)) return json({ error: "origin not allowed" }, 403, headers);
    const body = await request.text();
    if (body.length > 1000) return json({ error: "too big" }, 413, headers);
    let data;
    try { data = JSON.parse(body); } catch (e) { return json({ error: "bad json" }, 400, headers); }
    const entry = validEntry(data);
    if (!entry) return json({ error: "rejected" }, 422, headers);
    if (entry.day && entry.day !== dayKey(now) && entry.day !== dayKey(now - 86_400_000)) return json({ error: "wrong day" }, 422, headers); // today, or yesterday for a run that crossed midnight
    const day = entry.day ?? null;

    const ip = await hashIp(request.headers.get("CF-Connecting-IP") || "unknown", env.SALT || "zc");
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM scores WHERE ip = ? AND ts > ?").bind(ip, now - WINDOW_MS).first();
    const hour = await env.DB.prepare("SELECT COUNT(*) AS n FROM scores WHERE ip = ? AND ts > ?").bind(ip, now - 3_600_000).first();
    if (recent.n > 0 || hour.n >= HOURLY_MAX) return json({ error: "slow down" }, 429, headers);

    const device = validDevice(data.device) ? await hashIp(data.device, env.SALT || "zc") : "";
    const key = entry.name.toLowerCase();
    const o = await ownerOf(env, key);
    if (o !== null && o !== device) return json({ error: "name taken", suggestion: await suggest(env, entry.name, device) }, 409, headers);
    if (o === null && device) {
      await env.DB.prepare("INSERT OR IGNORE INTO names (name_key, name, owner, ts) VALUES (?, ?, ?, ?)").bind(key, entry.name, device, now).run();
      if ((await ownerOf(env, key)) !== device) return json({ error: "name taken", suggestion: await suggest(env, entry.name, device) }, 409, headers); // lost a race
    }

    await env.DB.prepare("INSERT INTO scores (name, name_key, score, level, kills, ts, ip, day) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(entry.name, entry.name.toLowerCase(), entry.score, entry.level, entry.kills, now, ip, day).run();
    const better = await env.DB.prepare("SELECT COUNT(*) AS n FROM (SELECT MAX(score) AS m FROM scores WHERE day IS ? GROUP BY name_key) WHERE m > ?").bind(day, entry.score).first();
    return json({ ok: true, rank: better.n + 1 }, 200, headers);
  }
  return json({ error: "method not allowed" }, 405, headers);
}
