// Service worker: lets the game install to the home screen and play offline.
// Code and pages are network-first (updates show up on the next load, cache is the offline
// fallback). assets/ are cache-first. CACHE changes whenever an asset changes.
// The block between the markers is generated: run `npm run sw` after adding or changing files.
// PRECACHE-START
const CACHE = "zc-d419f85307";
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "favicon.ico",
  "js/assets.js",
  "js/audio.js",
  "js/cards.js",
  "js/collision.js",
  "js/config.js",
  "js/entities.js",
  "js/fullscreen.js",
  "js/fx.js",
  "js/game.js",
  "js/goals.js",
  "js/input.js",
  "js/intro.js",
  "js/leaderboard.js",
  "js/main.js",
  "js/online.js",
  "js/progress.js",
  "js/render.js",
  "js/render_fx.js",
  "js/render_intro.js",
  "js/storage.js",
  "js/tank_art.js",
  "js/themes.js",
  "js/touch.js",
  "js/version.js",
  "js/view.js",
  "js/waves.js",
  "assets/apple-touch-icon.png",
  "assets/favicon-32.png",
  "assets/favicon-48.png",
  "assets/font/comicneue.woff2",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/img/blood.webp",
  "assets/img/chick.webp",
  "assets/img/chicken.webp",
  "assets/img/crate.webp",
  "assets/img/egg.webp",
  "assets/img/eggsplat.webp",
  "assets/img/exp.webp",
  "assets/img/fencehoriz.webp",
  "assets/img/fencevert.webp",
  "assets/img/fog.webp",
  "assets/img/grass.webp",
  "assets/img/hut.webp",
  "assets/img/huthit.webp",
  "assets/img/pickup.webp",
  "assets/img/rain.webp",
  "assets/img/sight.webp",
  "assets/img/t_0.webp",
  "assets/img/t_1.webp",
  "assets/img/t_2.webp",
  "assets/img/t_3.webp",
  "assets/img/t_4.webp",
  "assets/img/t_5.webp",
  "assets/img/t_6.webp",
  "assets/img/t_7.webp",
  "assets/img/t_8.webp",
  "assets/img/t_9.webp",
  "assets/img/t_ammo.webp",
  "assets/img/t_bomb.webp",
  "assets/img/t_coop.webp",
  "assets/img/t_desckinetic.webp",
  "assets/img/t_descpower.webp",
  "assets/img/t_desctactics.webp",
  "assets/img/t_gameover.webp",
  "assets/img/t_kills.webp",
  "assets/img/t_kineticupgrade.webp",
  "assets/img/t_level.webp",
  "assets/img/t_levelstat.webp",
  "assets/img/t_life.webp",
  "assets/img/t_paused.webp",
  "assets/img/t_powerupgrade.webp",
  "assets/img/t_pressenter.webp",
  "assets/img/t_solo.webp",
  "assets/img/t_speedboost.webp",
  "assets/img/t_tacticsupgrade.webp",
  "assets/img/t_underline.webp",
  "assets/img/t_upgradeavailable.webp",
  "assets/img/t_zombiechickens.webp",
  "assets/img/turkey.webp",
  "assets/img/turkeyboss.webp",
  "assets/snd/bang.mp3",
  "assets/snd/c0.mp3",
  "assets/snd/c2.mp3",
  "assets/snd/c3.mp3",
  "assets/snd/c4.mp3",
  "assets/snd/c5.mp3",
  "assets/snd/gun2.mp3",
  "assets/snd/happymenu.mp3",
  "assets/snd/ingame.mp3",
  "assets/snd/levelup.mp3",
  "assets/snd/moving.mp3",
  "assets/snd/pickup.mp3",
  "assets/snd/rain.mp3",
  "assets/snd/rev.mp3",
  "assets/snd/siren.mp3",
  "assets/snd/squash.mp3",
  "assets/snd/t0.mp3",
  "assets/snd/t1.mp3",
  "assets/snd/tank.mp3",
  "assets/snd/thunder.mp3",
  "assets/snd/upgrade.mp3",
  "assets/snd/v_bonuspoints.mp3",
  "assets/snd/v_kinetic.mp3",
  "assets/snd/v_life.mp3",
  "assets/snd/v_power.mp3",
  "assets/snd/v_speedboost.mp3",
  "assets/snd/v_tactics.mp3",
  "assets/snd/v_upgrade.mp3",
  "assets/snd/v_zombiechickens.mp3"
];
// PRECACHE-END

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const cacheFirst = url.pathname.includes("/assets/");
  e.respondWith(
    cacheFirst
      ? caches.match(req).then((hit) => hit || fetchAndStore(req))
      : fetchAndStore(req).catch(() => caches.match(req, { ignoreSearch: true })),
  );
});

function fetchAndStore(req) {
  return fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
}
