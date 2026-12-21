// The shared leaderboard, client side (see worker/README.md to set up the server). Everything here
// fails quietly: with no API address, no network or a server error the game just plays on, and
// scores are still kept on the device.
import { load, save } from "./storage.js";
import { cleanName, isRude, NAME_MAX } from "./leaderboard.js";

const API_URL = "https://zombie-chickens-scores.benselby2a.workers.dev"; // the deployed Worker (worker/README.md)
export const apiUrl = () => load("lburl", API_URL); // (the saved value lets tests point at a stub)
export const enabled = () => !!apiUrl();

// What the GLOBAL tab shows: state is "idle" | "loading" | "ok" | "error".
export const board = { state: "idle", rows: [], at: 0 };

export function loadBoard(force = false) {
  if (!enabled() || board.state === "loading") return;
  const age = Date.now() - board.at;
  if (!force && ((board.state === "ok" && age < 60_000) || (board.state === "error" && age < 15_000))) return; // a failed fetch waits 15 s
  board.state = "loading";
  fetch(`${apiUrl()}/scores?limit=20`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((rows) => { board.rows = Array.isArray(rows) ? rows : []; board.state = "ok"; board.at = Date.now(); })
    .catch(() => { board.state = "error"; board.at = Date.now(); });
}

export const playerName = () => load("name", "");

// A random id for this device, kept in localStorage; it proves you are the one who claimed your name.
export function deviceId() {
  let id = load("device", "");
  if (!/^[0-9a-f]{32}$/.test(id)) {
    id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    save("device", id);
  }
  return id;
}

// Is this name free for us? Returns { ok: true } or { ok: false, suggestion }. Offline or on any error: ok.
export async function checkName(name) {
  if (!enabled()) return { ok: true };
  try {
    const r = await fetch(`${apiUrl()}/names?name=${encodeURIComponent(name)}&device=${deviceId()}`);
    const j = r.ok ? await r.json() : null;
    return j && j.ok === false ? { ok: false, suggestion: j.suggestion || "" } : { ok: true };
  } catch (e) { return { ok: true }; }
}

// Asks for a name (a plain browser prompt works everywhere, including iPhone). A name someone else owns
// gets a suggestion (ben -> ben1) to accept or change. Resolves to the saved name or "".
export async function askName(suggestion = "") {
  let def = suggestion || playerName(), note = "";
  for (let tries = 0; tries < 4; tries++) {
    const raw = window.prompt(`${note}Name for the leaderboard (letters and numbers, up to ${NAME_MAX})`, def);
    save("nameAsked", true);
    if (raw == null) return playerName();
    const name = cleanName(raw);
    if (!name || isRude(name)) { def = playerName(); note = "That name can't be used. "; continue; }
    const c = await checkName(name);
    if (c.ok) { save("name", name); return name; }
    def = c.suggestion || name;
    note = `"${name}" is already taken by another player. ${c.suggestion ? `How about "${c.suggestion}"? ` : ""}`;
  }
  return playerName();
}

// Sends a finished run. The first time it asks for a name; cancelling keeps the run private.
export function submitRun(run) {
  if (!enabled() || run.score <= 0) return;
  setTimeout(async () => { // after the game over screen has drawn
    let name = playerName();
    if (!name && !load("nameAsked", false)) name = await askName();
    if (!name) return;
    const send = (n) => fetch(`${apiUrl()}/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: n, device: deviceId(), score: run.score, level: run.level, kills: run.kills }),
      keepalive: true,
    });
    try {
      let r = await send(name);
      if (r.status === 409) { // someone else claimed this name since: pick another and send again
        const j = await r.json().catch(() => ({}));
        save("name", "");
        name = await askName(j.suggestion || "");
        if (!name) return;
        r = await send(name);
      }
      if (r.ok) { board.at = 0; if (board.state === "ok") board.state = "idle"; }
    } catch (e) { /* offline: the score stays on the device */ }
  }, 700);
}
