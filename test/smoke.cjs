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
    await page.addInitScript(() => localStorage.setItem("zc_lburl", '""')); // tests never talk to the real leaderboard
    await page.goto(url);
    await page.waitForFunction(() => window.__zc && window.__zc.start() !== false, null, { timeout: 15000 }).catch(() => {});
    const s = (fn, arg) => page.evaluate(fn, arg);
    if ((await s(() => window.__zc.G.screen)) !== "intro") fail("start did not open the intro");
    // Step through every phase of the intro, letting the page render each one.
    for (const f of [60, 120, 200, 340, 480, 560, 700, 830, 900, 940, 1000, 1060, 1150, 1230, 1300]) {
      await s((n) => { const z = window.__zc; z.tick(n - z.G.introFrame); }, f);
      await page.waitForTimeout(20);
    }
    await s(() => window.__zc.tick(300));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("intro did not end at the menu");
    // After the first launch the intro is skipped: the tap-to-start screen goes straight to the menu.
    await s(() => { const z = window.__zc; z.G.screen = "game"; });
    await s(() => { window.__zc.G.screen = "menu"; });
    if (!(await s(() => localStorage.getItem("zc_introSeen")))) fail("the intro was not remembered");
    // Enter skips the intro.
    await s(() => window.__zc.beginIntro());
    await s(() => window.__zc.tick(30));
    await page.keyboard.press("Enter");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("Enter did not skip the intro");

    // A click or tap skips the intro too.
    await s(() => window.__zc.beginIntro());
    await s(() => window.__zc.tick(30));
    await page.mouse.click(400, 300);
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("a click did not skip the intro");

    await page.keyboard.press("KeyX");
    await s(() => window.__zc.tick(2));
    if ((await s(() => localStorage.getItem("zc_muted"))) !== "true") fail("X did not mute (or mute was not saved)");
    await page.keyboard.press("KeyX");
    await s(() => window.__zc.tick(2));
    if ((await s(() => localStorage.getItem("zc_muted"))) !== "false") fail("X did not unmute");

    await page.keyboard.press("Enter");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "game") fail("Enter did not start the game");
    // The very first game explains the controls first and waits; Enter starts play.
    const help = await s(() => { const { G, tick } = window.__zc; const t0 = G.player.pos.x; tick(30); return { help: G.help, still: G.player.pos.x === t0 }; });
    if (!help.help || !help.still) fail(`first game did not show the how-to-play card: ${JSON.stringify(help)}`);
    await page.keyboard.press("Enter");
    await s(() => window.__zc.tick(2));
    if (await s(() => window.__zc.G.help)) fail("Enter did not close the how-to-play card");
    await s(() => window.__zc.tick(200));
    if ((await s(() => window.__zc.G.currentlevel)) !== 0) fail("level 1 did not start");

    // Leaving the page pauses the game (window blur, then hidden tab); P resumes.
    await s(() => window.dispatchEvent(new Event("blur")));
    if (!(await s(() => window.__zc.G.paused))) fail("blur did not pause the game");
    await page.keyboard.press("KeyP");
    await s(() => window.__zc.tick(2));
    if (await s(() => window.__zc.G.paused)) fail("P did not resume");
    await s(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    if (!(await s(() => window.__zc.G.paused))) fail("hidden tab did not pause the game");
    await s(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); window.__zc.G.paused = false; });

    // Pause menu: Esc opens and closes it, - lowers the volume, R restarts from level 1, Q quits.
    const tap = async (k) => { await page.keyboard.press(k); await s(() => window.__zc.tick(2)); };
    await tap("Escape");
    if (!(await s(() => window.__zc.G.paused))) fail("Esc did not open the pause menu");
    await tap("Escape");
    if (await s(() => window.__zc.G.paused)) fail("Esc did not close the pause menu");
    await tap("Escape");
    await tap("Minus");
    if (!(Number(await s(() => localStorage.getItem("zc_volume"))) < 0.8)) fail("- did not lower the volume");
    await tap("Equal");
    await s(() => { window.__zc.G.player.score = 7; });
    await tap("KeyR");
    const r = await s(() => { const { G } = window.__zc; return { screen: G.screen, paused: G.paused, level: G.currentlevel, score: G.player.score }; });
    if (r.screen !== "game" || r.paused || r.level !== -1 || r.score !== 0) fail(`R did not restart: ${JSON.stringify(r)}`);
    await tap("Escape");
    await tap("KeyQ");
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("Q did not quit to the menu");
    await tap("Enter");
    if ((await s(() => window.__zc.G.screen)) !== "game") fail("could not start again after quitting");
    await s(() => window.__zc.tick(200));

    // Play ~2 minutes of game time with the tank aiming at the nearest enemy.
    const stats = await s(() => {
      const { G, tick } = window.__zc;
      const t = performance.now();
      for (let i = 0; i < 7200; i++) {
        const pl = G.player;
        let near = null, best = Infinity;
        for (const e of G.egen.enemies) {
          const d = e && e.alive ? Math.hypot(e.pos.x - pl.pos.x, e.pos.y - pl.pos.y) : Infinity;
          if (d < best) { best = d; near = e; }
        }
        if (near) pl.turretAngle = Math.atan2(near.pos.x - pl.pos.x, -(near.pos.y - pl.pos.y));
        pl.fire(Math.trunc(G.now / 3) * 3);
        tick(1);
        if (G.screen !== "game") break;
      }
      return { ms: performance.now() - t, level: G.currentlevel, score: G.player.score, screen: G.screen };
    });
    if (stats.score <= 0) fail(`no kills in 2 min of firing: ${JSON.stringify(stats)}`);

    // Boss: jump to level 5 (index 4) with slow enemies and wait for the boss to spawn.
    await s(() => { const { G } = window.__zc; G.screen = "game"; G.hutches.forEach((h) => { h.alive = true; h.lives = 4; }); G.egen.killAll(); G.currentlevel = 4; G.rest = -1; G.egen.setupEnemies(G.levels[4].maxenemy, 0.01); });
    const boss = await s(() => {
      const { G, tick } = window.__zc;
      for (let i = 0; i < 4000; i++) {
        tick(1);
        const b = G.egen.enemies.find((e) => e && e.alive && e.boss);
        if (b) return { lives: b.lives, alert: G.bossAlert > G.now };
      }
      return null;
    });
    if (!boss || !boss.alert) fail(`no boss on level 5: ${JSON.stringify(boss)}`);
    await page.waitForTimeout(150); // let the renderer draw the boss and its health bar

    // Upgrades work mid-level, as in the original: a number key buys one (charging its price).
    await s(() => { const { G } = window.__zc; G.player.points = 45; });
    await tap("Digit2");
    const bought = await s(() => { const { G } = window.__zc; return { points: G.player.points, power: G.player.weapon.level_power }; });
    if (bought.points !== 35 || bought.power !== 2) fail(`upgrade purchase wrong: ${JSON.stringify(bought)}`);
    await page.waitForTimeout(100);

    // Shared leaderboard against a stub server: game over asks for a name and posts the run.
    const posts = [];
    await page.route("https://lb.test/**", (route) => {
      const rq = route.request();
      if (rq.method() === "POST") { posts.push(JSON.parse(rq.postData())); return route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"rank":1}', headers: { "access-control-allow-origin": "*" } }); }
      if (rq.url().includes("/names")) return route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}', headers: { "access-control-allow-origin": "*" } });
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ name: "Tester", score: 9, level: 1, kills: 3, ts: 1 }]), headers: { "access-control-allow-origin": "*" } });
    });
    page.on("dialog", (d) => d.accept("Tester"));
    await s(() => localStorage.setItem("zc_lburl", JSON.stringify("https://lb.test")));
    await s(() => { const { G, tick } = window.__zc; G.screen = "game"; G.player.score = Math.max(G.player.score, 5); G.hutches.forEach((h) => { h.alive = false; }); tick(1); });
    if ((await s(() => window.__zc.G.screen)) !== "over") fail("game over not reached");
    for (let i = 0; i < 30 && !posts.length; i++) await page.waitForTimeout(50);
    if (!posts.length || posts[0].name !== "Tester" || !(posts[0].score > 0)) fail(`score was not posted: ${JSON.stringify(posts)}`);
    // Right after game over, keys and taps are ignored (no accidental click-through) ...
    await page.keyboard.press("Enter");
    await page.mouse.click(640, 300);
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "over") fail("game over screen was skipped by a stray key or click");
    await s(() => window.__zc.tick(90));
    await page.mouse.click(640, 300); // ... and a click away from the buttons never leaves it
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "over") fail("clicking empty space left the game over screen");
    await page.keyboard.press("KeyH");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "scores") fail("H on the game over screen did not open the high scores");
    await page.keyboard.press("KeyG");
    await s(() => window.__zc.tick(2));
    await page.waitForTimeout(150);
    const lb = await s(() => window.__zc.G.scoresTab);
    if (lb !== "global") fail(`G did not open the global tab: ${lb}`);
    await page.keyboard.press("Escape");
    await s(() => window.__zc.tick(2));
    await s(() => localStorage.setItem("zc_lburl", '""'));
    await s(() => { window.__zc.G.screen = "over"; window.__zc.G.endtime = -1e9; });
    await s(() => window.__zc.tick(1));
    const best = await s(() => JSON.parse(localStorage.getItem("zc_best") || "null"));
    if (!best || best.score <= 0) fail(`best score not saved: ${JSON.stringify(best)}`);
    await page.keyboard.press("Escape");
    await s(() => window.__zc.tick(1));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("Escape did not return to menu");

    // High scores screen: H opens it (there is a recorded run by now), Escape closes it.
    await page.keyboard.press("KeyH");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "scores") fail("H did not open the high scores");
    await page.keyboard.press("Escape");
    await s(() => window.__zc.tick(2));
    if ((await s(() => window.__zc.G.screen)) !== "menu") fail("Escape did not leave the high scores");

    // Saved progress: C continues from the saved level with its score and upgrades.
    await s(() => localStorage.setItem("zc_progress", JSON.stringify({ level: 3, score: 55, points: 4, up: [2, 1, 1], lives: [4, 3, 2, 1] })));
    await page.keyboard.press("KeyC");
    await s(() => window.__zc.tick(400));
    const c = await s(() => { const { G } = window.__zc; return { screen: G.screen, level: G.currentlevel, score: G.player.score, up: G.player.weapon.levels(), lives: G.hutches.map((h) => h.lives) }; });
    if (c.screen !== "game" || c.level !== 3 || c.score < 55 || c.up[0] !== 2 || c.lives[3] > 1) fail(`continue did not restore progress: ${JSON.stringify(c)}`);
    await s(() => { localStorage.removeItem("zc_progress"); window.__zc.G.screen = "menu"; });

    // Touch: tap starts, sticks drive the tank.
    const tp = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
    tp.on("pageerror", (e) => errors.push(`touch: ${e.message}`));
    await tp.addInitScript(() => { localStorage.setItem("zc_lburl", '""'); localStorage.setItem("zc_helpSeen", "true"); });
    await tp.goto(url);
    await tp.waitForFunction(() => window.__zc && window.__zc.start() !== false, null, { timeout: 15000 });
    await tp.touchscreen.tap(500, 400);
    await tp.evaluate(() => window.__zc.tick(2));
    if ((await tp.evaluate(() => window.__zc.G.screen)) !== "menu") fail("tap did not skip the intro");
    await tp.touchscreen.tap(200, 300);
    await tp.evaluate(() => window.__zc.tick(200));
    if ((await tp.evaluate(() => window.__zc.G.screen)) !== "game") fail("tap did not start the game");
    const moved = await tp.evaluate(() => {
      const c = document.getElementById("game");
      const r = c.getBoundingClientRect();
      const { G, tick, view } = window.__zc;
      const ev = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: "touch", clientX: r.left + (x - view.x0) * r.width / view.w, clientY: r.top + (y - view.y0) * r.height / view.h, bubbles: true }));
      const p0 = { ...G.player.pos };
      ev("pointerdown", 200, 500); ev("pointermove", 200, 420); tick(60); ev("pointerup", 200, 420);
      return Math.hypot(G.player.pos.x - p0.x, G.player.pos.y - p0.y);
    });
    const fill = await tp.evaluate(() => {
      const c = document.getElementById("game");
      return { fills: c.clientWidth === innerWidth && c.clientHeight === innerHeight, extended: window.__zc.view.y0 < 0, backing: c.width > 0 };
    });
    if (!fill.fills || !fill.extended) fail(`canvas must fill the window and the view extend on a 4:3 screen: ${JSON.stringify(fill)}`);
    if (moved < 20) fail(`drive stick barely moved the tank (${moved.toFixed(1)}px)`);
    const swOk = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return !!r;
    });
    if (!swOk) fail("service worker not registered");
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
