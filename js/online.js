// The shared leaderboard, client side (see worker/README.md to set up the server). Everything here
// fails quietly: with no API address, no network or a server error the game just plays on, and
// scores are still kept on the device.
import { load, save } from "./storage.js";
import { cleanName, isRude, NAME_MAX, dayKey } from "./leaderboard.js";

const API_URL = "https://zombie-chickens-scores.benselby2a.workers.dev"; // the deployed Worker (worker/README.md)
export const apiUrl = () => load("lburl", API_URL); // (the saved value lets tests point at a stub)
export const enabled = () => !!apiUrl();

// What the GLOBAL and TODAY tabs show: state is "idle" | "loading" | "ok" | "error".
export const boards = {
  global: { state: "idle", rows: [], at: 0, day: null },
  daily: { state: "idle", rows: [], at: 0, day: null },
};

// kind: "global" (normal runs) or "daily" (today's daily run).
export function loadBoard(kind = "global", force = false) {
  const board = boards[kind];
  const day = kind === "daily" ? dayKey(Date.now()) : null;
  if (!enabled() || board.state === "loading") return;
  if (!force && board.state === "ok" && board.day === day && Date.now() - board.at < 60_000) return;
  board.state = "loading";
  board.day = day;
  fetch(`${apiUrl()}/scores?limit=20${day ? `&day=${day}` : ""}`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((rows) => { board.rows = Array.isArray(rows) ? rows : []; board.state = "ok"; board.at = Date.now(); })
    .catch(() => { board.state = "error"; });
}

export const playerName = () => load("name", "");

// Asks for a name (a plain browser prompt works everywhere, including iPhone). Returns the saved name or "".
export function askName() {
  const raw = window.prompt(`Name for the leaderboard (letters and numbers, up to ${NAME_MAX})`, playerName());
  save("nameAsked", true);
  if (raw == null) return playerName();
  const name = cleanName(raw);
  if (!name || isRude(name)) return playerName();
  save("name", name);
  return name;
}

// Sends a finished run. The first time it asks for a name; cancelling keeps the run private.
export function submitRun(run) {
  if (!enabled() || run.score <= 0) return;
  setTimeout(() => { // after the game over screen has drawn
    let name = playerName();
    if (!name && !load("nameAsked", false)) name = askName();
    if (!name) return;
    fetch(`${apiUrl()}/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, score: run.score, level: run.level, kills: run.kills, ...(run.day ? { day: run.day } : {}) }),
      keepalive: true,
    }).then(() => { for (const b of Object.values(boards)) { b.at = 0; if (b.state === "ok") b.state = "idle"; } }).catch(() => {});
  }, 700);
}
