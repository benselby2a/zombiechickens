// Headless browser smoke test: loads the real page, plays through menu -> game -> game over
// using the window.__zc hook (runs updates instantly), and checks touch start. Prints one line
// on success, details on failure. Needs Playwright (npm i -D playwright) and Chromium.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]) === "/" ? "index.html" : decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

(async () => {
  const t0 = Date.now();
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const fail = (msg) => { throw new Error(msg); };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("requestfailed", (r) => errors.push(`failed: ${r.url()}`));
    await page.goto(url);
    await page.waitForFunction(() => window.__zc && window.__zc.start() !== false && window.__zc.G.screen === "menu", null, { timeout: 15000 }).catch(() => {});
    const s = (fn, arg) => page.evaluate(fn, arg);
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("did not reach menu");

    await page.keyboard.press("Enter");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "game") fail("Enter did not start the game");
    await s(() => window.__zc.tick(200));
    if ((await s(() => window.__zc.G.currentlevel)) !== 0) fail("level 1 did not start");

    // Play ~2 minutes of game time with the tank firing in circles.
    const stats = await s(() => {
      const { G, tick } = window.__zc;
      const t = performance.now();
      for (let i = 0; i < 7200; i++) {
        G.player.turretAngle += 0.05;
        G.player.fire(Math.trunc(G.now / 3) * 3);
        tick(1);
        if (G.screen !== "game") break;
      }
      return { ms: performance.now() - t, level: G.currentlevel, score: G.player.score, screen: G.screen };
    });
    if (stats.score <= 0) fail(`no kills in 2 min of firing: ${JSON.stringify(stats)}`);

    await s(() => { const { G, tick } = window.__zc; G.screen = "game"; G.hutches.forEach((h) => { h.alive = false; }); tick(1); });
    if ((await s(() => window.__zc.G.screen)) !== "over") fail("game over not reached");
    await s(() => window.__zc.tick(1));
    await page.keyboard.press("Escape");
    await s(() => window.__zc.tick(1));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("Escape did not return to menu");

    // Touch: tap starts, sticks drive the tank.
    const tp = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    tp.on("pageerror", (e) => errors.push(`touch: ${e.message}`));
    await tp.goto(url);
    await tp.waitForFunction(() => window.__zc && window.__zc.start() !== false, null, { timeout: 15000 });
    await tp.touchscreen.tap(500, 400);
    await tp.evaluate(() => window.__zc.tick(200));
    if ((await tp.evaluate(() => window.__zc.G.screen)) !== "game") fail("tap did not start the game");
    const moved = await tp.evaluate(() => {
      const c = document.getElementById("game");
      const r = c.getBoundingClientRect();
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", clientX: r.left + x * r.width / 1280, clientY: r.top + y * r.height / 720, bubbles: true }));
      const { G, tick } = window.__zc;
      const p0 = { ...G.player.pos };
      ev("pointerdown", 200, 500); ev("pointermove", 200, 420); tick(60); ev("pointerup", 200, 420);
      return Math.hypot(G.player.pos.x - p0.x, G.player.pos.y - p0.y);
    });
    if (moved < 20) fail(`drive stick barely moved the tank (${moved.toFixed(1)}px)`);
    if (errors.length) fail(errors.join("\n"));
    console.log(`smoke ok in ${((Date.now() - t0) / 1000).toFixed(1)}s (2 min of play simulated in ${stats.ms.toFixed(0)}ms, level ${stats.level + 1}, score ${stats.score})`);
  } catch (e) {
    console.error(`SMOKE FAIL: ${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();
