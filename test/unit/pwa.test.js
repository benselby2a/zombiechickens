import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "../../tools/update_sw.mjs";

test("sw.js precache list is current (fix: npm run sw)", () => {
  const { sw, next } = build();
  assert.equal(sw, next);
});

test("manifest icons exist", () => {
  const m = JSON.parse(readFileSync(new URL("../../manifest.webmanifest", import.meta.url), "utf8"));
  for (const i of m.icons) assert.ok(existsSync(new URL(`../../${i.src}`, import.meta.url)), i.src);
});
