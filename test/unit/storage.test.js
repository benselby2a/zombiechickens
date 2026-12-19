import { test } from "node:test";
import assert from "node:assert/strict";
import { load, save } from "../../js/storage.js";

test("falls back when storage is missing, and round-trips when present", () => {
  assert.equal(load("best", 7), 7); // no localStorage in Node
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  save("best", { score: 5 });
  assert.deepEqual(load("best", null), { score: 5 });
  assert.equal(mem.has("zc_best"), true);
  globalThis.localStorage = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(load("best", 1), 1);
  assert.doesNotThrow(() => save("best", 2));
  delete globalThis.localStorage;
});
