// Regenerates the PRECACHE block in sw.js: every file the game needs offline, plus a cache name
// derived from the contents of assets/ (so changed assets replace stale cached ones).
// Usage: node tools/update_sw.mjs          (write)    node tools/update_sw.mjs --check  (exit 1 if stale)
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const walk = (dir) =>
  readdirSync(join(root, dir)).flatMap((n) => {
    const rel = `${dir}/${n}`;
    return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel];
  });

export function build() {
  const assets = walk("assets").sort();
  const files = ["./", "index.html", "manifest.webmanifest", "favicon.ico", ...walk("js").sort(), ...assets];
  const hash = createHash("sha1");
  for (const f of assets) hash.update(f).update(readFileSync(join(root, f)));
  const block = `// PRECACHE-START\nconst CACHE = "zc-${hash.digest("hex").slice(0, 10)}";\nconst PRECACHE = ${JSON.stringify(files, null, 2)};\n// PRECACHE-END`;
  const sw = readFileSync(join(root, "sw.js"), "utf8");
  const next = sw.replace(/\/\/ PRECACHE-START[\s\S]*?\/\/ PRECACHE-END/, block);
  return { sw, next };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { sw, next } = build();
  if (process.argv.includes("--check")) process.exit(sw === next ? 0 : 1);
  writeFileSync(join(root, "sw.js"), next);
  console.log(`sw.js updated (${next.length} bytes)`);
}
