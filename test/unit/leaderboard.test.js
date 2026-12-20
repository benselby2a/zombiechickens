import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { cleanName, isRude, validEntry, maxKills, dayKey } from "../../js/leaderboard.js";
import { handle } from "../../worker/handler.js";

test("names are cleaned and rude ones caught", () => {
  assert.equal(cleanName("  <b>Ben</b>   S  "), "bBenb S");
  assert.equal(cleanName("Ben  Selby!!"), "Ben Selby");
  assert.equal(cleanName("x".repeat(40)).length, 12);
  assert.equal(cleanName(null), "");
  assert.ok(isRude("Sh1t") && isRude("f.u.c.k") && isRude("BITCH"));
  assert.ok(!isRude("Hancock") && !isRude("Grapes") && !isRude("Ben"));
});

test("only believable scores are accepted", () => {
  const ok = { name: "Ben", score: 120, level: 5, kills: 40 };
  assert.deepEqual(validEntry(ok), ok);
  for (const bad of [
    null, "x", {}, { ...ok, name: "" }, { ...ok, name: "shit" }, { ...ok, score: 0 }, { ...ok, score: 1.5 },
    { ...ok, score: 99999999 }, { ...ok, level: 0 }, { ...ok, level: 9999 }, { ...ok, kills: -1 },
    { ...ok, kills: maxKills(5) + 1 }, { ...ok, score: "120" },
  ]) assert.equal(validEntry(bad), null, JSON.stringify(bad));
});

// A real SQLite database behind the small part of the D1 API the handler uses.
function fakeEnv() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../../worker/schema.sql", import.meta.url), "utf8"));
  const prep = (sql) => ({
    bind: (...a) => ({
      all: async () => ({ results: db.prepare(sql).all(...a) }),
      first: async () => db.prepare(sql).get(...a) ?? null,
      run: async () => { db.prepare(sql).run(...a); return {}; },
    }),
  });
  return { DB: { prepare: prep }, ALLOWED_ORIGINS: "https://game.test", SALT: "s" };
}
const req = (method, body, headers = {}) => new Request("https://api.test/scores", { method, body: body && JSON.stringify(body), headers: { Origin: "https://game.test", "CF-Connecting-IP": "1.2.3.4", ...headers } });

test("API: post, rank, one row per name, newest best wins", async () => {
  const env = fakeEnv();
  let t = 1_000_000;
  const post = (e, ip) => handle(req("POST", e, { "CF-Connecting-IP": ip }), env, (t += 60_000));
  assert.deepEqual(await (await post({ name: "Ann", score: 100, level: 4, kills: 30 }, "a")).json(), { ok: true, rank: 1 });
  assert.deepEqual(await (await post({ name: "Bob", score: 300, level: 6, kills: 60 }, "b")).json(), { ok: true, rank: 1 });
  assert.deepEqual(await (await post({ name: "ann", score: 50, level: 3, kills: 20 }, "c")).json(), { ok: true, rank: 3 });
  const res = await handle(req("GET"), env, t);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://game.test");
  const rows = await res.json();
  assert.deepEqual(rows.map((r) => [r.name, r.score]), [["Bob", 300], ["Ann", 100]]); // Ann once, with her best
});

test("API: bad input, other origins and floods are refused", async () => {
  const env = fakeEnv();
  const now = 5_000_000;
  const good = { name: "Ann", score: 100, level: 4, kills: 30 };
  assert.equal((await handle(req("POST", { ...good, score: 9e9 }), env, now)).status, 422);
  assert.equal((await handle(req("POST", good, { Origin: "https://evil.test" }), env, now)).status, 403);
  assert.equal((await handle(new Request("https://api.test/scores", { method: "POST", body: "nope", headers: { Origin: "https://game.test" } }), env, now)).status, 400);
  assert.equal((await handle(req("POST", good), env, now)).status, 200);
  assert.equal((await handle(req("POST", good), env, now + 2000)).status, 429); // same IP within 10 s
  assert.equal((await handle(req("POST", good), env, now + 11_000)).status, 200);
  assert.equal((await handle(new Request("https://api.test/other"), env, now)).status, 404);
  assert.equal((await (await handle(new Request("https://api.test/"), env, now)).json()).service, "zombie-chickens-scores"); // health check
  assert.equal((await handle(req("OPTIONS"), env, now)).status, 204);
  const evil = await handle(req("GET", null, { Origin: "https://evil.test" }), env, now);
  assert.equal(evil.headers.get("Access-Control-Allow-Origin"), null); // browsers on other sites can't read it
});

test("the single-file build for the dashboard (worker/dist/worker.js) serves the API", async () => {
  const { default: worker } = await import("../../worker/dist/worker.js");
  const env = fakeEnv();
  const ok = await worker.fetch(req("POST", { name: "Dist", score: 10, level: 1, kills: 3 }), env);
  assert.equal(ok.status, 200);
  assert.deepEqual((await (await worker.fetch(req("GET"), env)).json()).map((r) => r.name), ["Dist"]);
});

test("daily runs have their own board and only accept today's date", async () => {
  const env = fakeEnv();
  const now = Date.parse("2026-12-20T15:00:00Z");
  const post = (e, ip) => handle(req("POST", e, { "CF-Connecting-IP": ip }), env, now);
  assert.equal(dayKey(now), "2026-12-20");
  assert.equal((await post({ name: "Ann", score: 100, level: 4, kills: 30, day: "2026-12-20" }, "a")).status, 200);
  assert.equal((await post({ name: "Bob", score: 500, level: 8, kills: 90 }, "b")).status, 200); // a normal run
  assert.equal((await post({ name: "Cat", score: 50, level: 2, kills: 10, day: "2026-12-19" }, "c")).status, 200); // run that crossed midnight
  assert.equal((await post({ name: "Dan", score: 50, level: 2, kills: 10, day: "2026-12-01" }, "d")).status, 422);
  assert.equal((await post({ name: "Eve", score: 50, level: 2, kills: 10, day: "nope" }, "e")).status, 422);
  const get = async (qs) => (await (await handle(new Request(`https://api.test/scores${qs}`, { headers: { Origin: "https://game.test" } }), env, now)).json()).map((r) => r.name);
  assert.deepEqual(await get(""), ["Bob"]); // the global board has no daily runs
  assert.deepEqual(await get("?day=2026-12-20"), ["Ann"]);
  assert.equal((await handle(new Request("https://api.test/scores?day=bad", { headers: { Origin: "https://game.test" } }), env, now)).status, 400);
});

test("names belong to the first device that posts under them, and taken names get a suggestion", async () => {
  const env = fakeEnv();
  let t = 5_000_000;
  const A = "a".repeat(32), B = "b".repeat(32);
  const post = (e, ip) => handle(req("POST", e, { "CF-Connecting-IP": ip }), env, (t += 60_000));
  const check = (name, device) => handle(new Request(`https://api.test/names?name=${name}&device=${device}`, { headers: { Origin: "https://game.test" } }), env, t).then((r) => r.json());
  assert.deepEqual(await check("Ben", A), { ok: true }); // free
  assert.equal((await post({ name: "Ben", device: A, score: 100, level: 4, kills: 30 }, "1")).status, 200);
  assert.deepEqual(await check("ben", A), { ok: true }); // still mine (any case)
  assert.deepEqual(await check("Ben", B), { ok: false, suggestion: "Ben1" });
  const res = await post({ name: "BEN", device: B, score: 500, level: 6, kills: 60 }, "2");
  assert.equal(res.status, 409);
  assert.equal((await res.json()).suggestion, "BEN1");
  assert.equal((await post({ name: "Ben1", device: B, score: 500, level: 6, kills: 60 }, "2")).status, 200);
  assert.deepEqual(await check("Ben1", A), { ok: false, suggestion: "Ben2" }); // Ben1 is B's now
  assert.equal((await post({ name: "Ben", device: A, score: 200, level: 5, kills: 40 }, "3")).status, 200); // owner keeps posting
});
